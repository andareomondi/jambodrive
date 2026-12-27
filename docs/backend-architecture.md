# Cosmara Backend: Architecture Design

Status: draft for review. Nothing here is built yet.
Source of truth for the current system: the Supabase project `carhire` (public schema, 24 tables reviewed) and the Next.js app in this repo.

---

## 1. Goals and non-goals

**Goals**

- Replace Supabase (auth, Postgres, storage, RLS, RPC, pg_cron) with a self-hosted backend that we own.
- Keep the Next.js frontend. It calls the new API instead of Supabase.
- Preserve every current behaviour: bookings, M-Pesa and Paystack payments, partner onboarding, shop orders, tours, weddings, airport pickups, reviews, gallery, support requests, and all email notifications.
- Keep one clear place for business rules. Today some of them live in Postgres triggers, RPCs and RLS. After the move they live in Django services, with tests.
- Make permissions explicit in code, not spread across RLS policies.

**Non-goals (for the first release)**

- Multi-tenant SaaS, mobile apps, realtime push (the app polls or refreshes today; keep that).
- A rewrite of the UI.

---

## 2. Stack and deployment

| Concern | Choice | Why |
|---|---|---|
| Language and framework | Python 3.12, Django 6.x, Django REST Framework | Chosen by the team. Batteries included: ORM, migrations, admin, auth. |
| Database | PostgreSQL 16 on the VPS | Same engine as today, so types and constraints carry over. |
| App server | gunicorn behind Nginx | Standard, low memory. |
| TLS | Let's Encrypt via Certbot on Nginx | Free, automatic renewal. |
| Background work | systemd timers calling `manage.py` commands | No Redis or Celery needed for the two scheduled jobs. Revisit if email volume grows. |
| Object storage and CDN | Cloudflare R2 with a custom domain `images.cosmara.co.ke` | Free egress, cache through Cloudflare. |
| Email | Resend (existing account and sending domain) | Already in use from app code. |
| Payments | M-Pesa Daraja (STK push) and Paystack (cards), as the app uses today | Unchanged providers, new webhook endpoints. |
| Error tracking | Sentry (free tier) | Replaces what Supabase logs gave us. |
| Backups | Nightly `pg_dump` (encrypted) to a separate R2 bucket, 30-day retention | Supabase did this for us; we must now. |

**Domains**

- `cosmara.co.ke`: Next.js frontend (unchanged).
- `api.cosmara.co.ke`: Django API. Same parent domain as the frontend so the HttpOnly auth cookies are same-site.
- `images.cosmara.co.ke`: R2 bucket for public images (cars, shop, gallery, tours, weddings).

**Processes on the VPS**

```
nginx            :443  -> gunicorn (unix socket)
gunicorn         Django app (N workers)
postgres         local, not exposed
systemd timers   expire_unpaid_bookings (every 5 min)
                 close_past_airport_pickups (every 30 min)
                 send_pending_emails (every 1 min, see section 9)
                 db_backup (nightly)
```

---

## 3. Project layout

```
cosmara-api/
  config/                  settings split: base.py, prod.py, test.py; urls.py; wsgi.py
  apps/
    core/                  base models (UUID pk, timestamps), permissions, pagination, errors, audit
    accounts/              User, SocialIdentity, auth endpoints, Google sign-in
    cars/                  Car, car availability, car list and detail
    reviews/               Review, rating sync
    bookings/              Booking, availability checks, booking lifecycle
    payments/              Payment (polymorphic), M-Pesa and Paystack clients, webhooks
    airport/               AirportPickupRate, AirportPickup
    weddings/              WeddingEventRequest, quotes
    tours/                 Tour, TourRequest
    shop/                  ShopProduct, ShopProductOption, ShopSettings, ShopOrder, items, events, returns
    partners/              PartnerApplication, PartnerCarSubmission, approval service
    gallery/               GalleryEvent
    support/               SupportRequest
    notifications/         EmailMessage (outbox), templates, Resend client, team copies
    storage/               R2 client, presigned upload and download URLs
  tests/                   pytest-django; contract tests against the current behaviour
  manage.py
```

Each app has `models.py`, `services.py` (business rules, the only place that changes state), `selectors.py` (read queries), `serializers.py`, `views.py`, `permissions.py`, `urls.py`, `tests/`. Views stay thin. Anything that changes state goes through `services.py`, and that is where emails and audit events are triggered.

---

## 4. Roles and permissions

Roles come from `profiles.role` today: `customer` (default), `facilitator`, `super_admin`. The app also has a legacy `admin` string in one place; it's dead code and will be removed, not ported.

Partner is **not** a role. A user is a partner when they have an approved `PartnerApplication` or own cars through `Car.partner`.

| Actor | Who | Can |
|---|---|---|
| Anonymous | No session | Browse cars, tours, gallery, shop, reviews; submit support, wedding and tour requests; start sign-up and sign-in |
| Customer | Any signed-in user | Own bookings, own airport pickups, own shop orders, own wedding and tour requests, write reviews for own completed bookings, own profile |
| Partner | Customer with an approved application | Read-only view of own cars and bookings on those cars (the renter's name, phone and email are never returned). Submit and edit their own application while it is a draft |
| Facilitator | `role = facilitator` | Staff bookings and car returns, shop staff tasks, moderation of reviews, read partner applications |
| Super admin | `role = super_admin` | Everything facilitators can do, plus role changes, car management, pricing, partner approval, tours and gallery management, shop product management |

Implementation:

- A custom DRF permission class per rule: `IsAuthenticatedUser`, `IsOwner`, `IsStaff` (facilitator or super_admin), `IsSuperAdmin`, `IsPartnerOfCar`.
- Object-level checks live in `services.py`, not only in the view, so they apply to every entry point.
- Facilitator and partner data is filtered in the selector layer, e.g. partners only ever see `Booking` rows whose car has `partner = request.user`, using a serializer that excludes renter fields.
- This replaces the 19 RLS policies. Every policy must be mapped to a permission before cutover (see section 14).

---

## 5. Data model

Naming: Django models use singular PascalCase. Table names follow `app_model`. Primary keys are UUIDs, **preserving the existing UUIDs** so links, email references and payment records still resolve after migration. Money is stored in whole KES (integer) for airport, shop and weddings, and as `Decimal` for cars and bookings, exactly as the current schema does. We keep that mix on purpose and document it, rather than silently changing types during the move.

### 5.1 Core and accounts

```python
# core/models.py
class TimeStampedModel(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    class Meta:
        abstract = True


class AuditEvent(models.Model):
    """New. There is no audit table today; see section 12."""
    id = models.BigAutoField(primary_key=True)
    actor = models.ForeignKey("accounts.User", null=True, on_delete=models.SET_NULL, related_name="+")
    action = models.CharField(max_length=80)          # e.g. "booking.status_changed"
    entity_type = models.CharField(max_length=40)     # e.g. "booking"
    entity_id = models.UUIDField(null=True)
    metadata = models.JSONField(default=dict, blank=True)  # never secrets, never full PII
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
```

```python
# accounts/models.py
class User(AbstractBaseUser, PermissionsMixin, TimeStampedModel):
    """Replaces auth.users + public.profiles. One table, one row per person."""
    email = models.EmailField(unique=True)              # stored lowercased
    full_name = models.CharField(max_length=160, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    profile_image = models.URLField(blank=True)
    role = models.CharField(max_length=20, default="customer",
            choices=[("customer", "Customer"), ("facilitator", "Facilitator"), ("super_admin", "Super admin")])
    total_bookings = models.PositiveIntegerField(default=0)
    join_date = models.DateTimeField(auto_now_add=True)
    is_active = models.BooleanField(default=True)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    # password is AbstractBaseUser.password (imported bcrypt hash, see section 7.4)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []


class SocialIdentity(TimeStampedModel):
    """Google sign-in link. One Google account maps to one user."""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="social_identities")
    provider = models.CharField(max_length=20, choices=[("google", "Google")])
    provider_uid = models.CharField(max_length=255)     # Google "sub" claim
    email_at_link = models.EmailField()
    class Meta:
        unique_together = [("provider", "provider_uid")]
```

### 5.2 Cars and reviews

```python
# cars/models.py
class Car(TimeStampedModel):
    name = models.CharField(max_length=120)
    model = models.CharField(max_length=120)
    year = models.PositiveSmallIntegerField()
    price = models.DecimalField(max_digits=10, decimal_places=2)           # rental price per day, KES
    rating = models.DecimalField(max_digits=3, decimal_places=2, default=0)  # maintained by reviews service
    reviews_count = models.PositiveIntegerField(default=0)                 # renamed from "reviews"
    image = models.URLField(blank=True)                                    # primary image on R2 CDN
    images = ArrayField(models.URLField(), default=list, blank=True)
    type = models.CharField(max_length=30, blank=True)
    seats = models.PositiveSmallIntegerField()
    transmission = models.CharField(max_length=10, choices=[("manual", "Manual"), ("automatic", "Automatic")])
    fuel = models.CharField(max_length=10, choices=[("petrol", "Petrol"), ("diesel", "Diesel"),
                                                     ("hybrid", "Hybrid"), ("electric", "Electric")])
    fuel_consumption = models.CharField(max_length=60, blank=True)
    features = ArrayField(models.CharField(max_length=80), default=list, blank=True)
    description = models.TextField(blank=True)
    available = models.BooleanField(default=True)                          # manual switch, separate from bookings
    chauffeured = models.BooleanField(default=False)
    partner = models.ForeignKey(User, null=True, blank=True, on_delete=models.PROTECT, related_name="cars")
    partner_payout_per_day = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    # Constraint: partner_payout_per_day IS NULL OR >= 0 (mirrors the existing check)
```

```python
# reviews/models.py
class Review(TimeStampedModel):
    car = models.ForeignKey(Car, on_delete=models.CASCADE, related_name="reviews")
    author = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name="reviews")
    booking = models.OneToOneField("bookings.Booking", null=True, blank=True, on_delete=models.SET_NULL)
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    title = models.CharField(max_length=120, blank=True)
    comment = models.TextField(max_length=1500, blank=True)
    author_name = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=10, default="pending",
              choices=[("pending", "Pending"), ("approved", "Approved"), ("rejected", "Rejected")])
```

`sync_car_rating` (a Postgres trigger today) becomes `reviews.services.recalculate_car_rating(car)`, called in the same transaction whenever a review's status changes.

### 5.3 Bookings and payments

Bookings are the core of the business, so their status rules move into code with explicit transitions (section 6).

```python
# bookings/models.py
class Booking(TimeStampedModel):
    STATUS = [("pending", "Pending"), ("confirmed", "Confirmed"), ("completed", "Completed"),
              ("cancelled", "Cancelled"), ("failed", "Failed")]
    car = models.ForeignKey(Car, on_delete=models.PROTECT, related_name="bookings")
    customer = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name="bookings")
    pickup_at = models.DateTimeField()
    return_at = models.DateTimeField()
    pickup_location = models.CharField(max_length=200)
    return_location = models.CharField(max_length=200)
    days = models.PositiveSmallIntegerField()
    total_price = models.DecimalField(max_digits=10, decimal_places=2)
    insurance = models.BooleanField(default=False)
    additional_features = ArrayField(models.CharField(max_length=80), default=list, blank=True)
    status = models.CharField(max_length=12, choices=STATUS, default="pending")
    notes = models.TextField(blank=True)
    # Payment state lives in Payment, not here (see below).
```

```python
# payments/models.py
class Payment(TimeStampedModel):
    """New, polymorphic. Replaces the mpesa_* and paystack columns that are copied across
    bookings, airport_pickups, wedding_event_requests, tour_requests and shop_orders."""
    PROVIDER = [("mpesa", "M-Pesa"), ("paystack", "Paystack")]
    STATUS = [("pending", "Pending"), ("paid", "Paid"), ("failed", "Failed"), ("refunded", "Refunded")]
    content_type = models.ForeignKey(ContentType, on_delete=models.PROTECT)
    object_id = models.UUIDField()
    target = GenericForeignKey("content_type", "object_id")
    purpose = models.CharField(max_length=20)            # "booking", "airport", "wedding", "tour", "shop", "additional_fee"
    provider = models.CharField(max_length=10, choices=PROVIDER)
    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=3, default="KES")
    status = models.CharField(max_length=10, choices=STATUS, default="pending")
    provider_reference = models.CharField(max_length=120, unique=True, null=True)  # checkout_request_id / paystack reference
    receipt_number = models.CharField(max_length=60, blank=True)
    payer_phone = models.CharField(max_length=20, blank=True)
    failure_reason = models.TextField(blank=True)
    push_attempts = models.PositiveSmallIntegerField(default=0)   # replaces mpesa_resend_count
    last_push_at = models.DateTimeField(null=True, blank=True)
    paid_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["content_type", "object_id"])]


class PaymentEvent(models.Model):
    """Raw provider callbacks, stored before processing. Makes webhooks replayable and idempotent."""
    id = models.BigAutoField(primary_key=True)
    provider = models.CharField(max_length=10)
    external_id = models.CharField(max_length=120)       # provider's event or transaction id
    payload = models.JSONField()
    processed_at = models.DateTimeField(null=True)
    class Meta:
        unique_together = [("provider", "external_id")]
```

`Booking`, `AirportPickup`, `WeddingEventRequest`, `TourRequest` and `ShopOrder` keep their business status but no longer store payment columns. Their `payment_status` is derived from the latest `Payment`, or kept as a denormalised field updated by the payments service. The denormalised field keeps list pages fast.

`additional_fee` (the existing `additional_fee_*` columns on bookings) becomes a second `Payment` row with `purpose="additional_fee"`, linked to the booking through a `reason` field on the payment. Nothing is lost.

### 5.4 Airport pickups

```python
# airport/models.py
class AirportPickupRate(TimeStampedModel):
    airport_code = models.CharField(max_length=10)
    airport_name = models.CharField(max_length=120)
    destination = models.CharField(max_length=120)
    fare_amount = models.PositiveIntegerField()          # KES, > 0
    currency = models.CharField(max_length=3, default="KES", editable=False)
    is_active = models.BooleanField(default=True)

class AirportPickup(TimeStampedModel):
    STATUS = [("pending_payment", "Pending payment"), ("payment_failed", "Payment failed"),
              ("requested", "Requested"), ("accepted", "Accepted"), ("in_progress", "In progress"),
              ("completed", "Completed"), ("rejected", "Rejected"), ("cancelled", "Cancelled")]
    customer = models.ForeignKey(User, on_delete=models.PROTECT, related_name="airport_pickups")
    rate = models.ForeignKey(AirportPickupRate, on_delete=models.PROTECT)
    airport_code = models.CharField(max_length=10)       # copied from rate at booking time
    airport_name = models.CharField(max_length=120)
    destination = models.CharField(max_length=120)
    fare_amount = models.PositiveIntegerField()          # copied, so later rate changes don't alter history
    arrival_at = models.DateTimeField()
    flight_number = models.CharField(max_length=20, blank=True)
    passenger_count = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(30)])
    luggage_count = models.PositiveSmallIntegerField(default=0, validators=[MaxValueValidator(50)])
    contact_phone = models.CharField(max_length=20)
    customer_notes = models.TextField(blank=True)
    admin_notes = models.TextField(blank=True)
    status = models.CharField(max_length=20, choices=STATUS, default="pending_payment")
```

### 5.5 Weddings and tours

```python
# weddings/models.py
class WeddingEventRequest(TimeStampedModel):
    STATUS = [("new", "New"), ("contacted", "Contacted"), ("quoted", "Quoted"),
              ("confirmed", "Confirmed"), ("cancelled", "Cancelled"), ("spam", "Spam")]
    customer = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="wedding_requests")
    contact_name = models.CharField(max_length=120)
    contact_email = models.EmailField(max_length=254)
    contact_phone = models.CharField(max_length=20)
    contact_method = models.CharField(max_length=10, blank=True,
                       choices=[("email", "Email"), ("whatsapp", "WhatsApp"), ("call", "Call")])
    event_date = models.DateField()
    venue = models.CharField(max_length=200, blank=True)
    budget_min = models.PositiveIntegerField()
    budget_max = models.PositiveIntegerField(null=True, blank=True)
    car_count = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(30)])
    preferred_car_types = ArrayField(models.CharField(max_length=30), default=list, blank=True)  # max 8
    sample_cars = models.ManyToManyField(Car, blank=True)                                        # replaces sample_car_ids
    color_scheme = models.CharField(max_length=120)
    notes = models.TextField(max_length=1500, blank=True)
    admin_notes = models.TextField(max_length=2000, blank=True)
    quote_amount = models.PositiveIntegerField(null=True, blank=True)
    quote_notes = models.TextField(max_length=2000, blank=True)
    status = models.CharField(max_length=12, choices=STATUS, default="new")
    payment_attempts = models.PositiveSmallIntegerField(default=0, validators=[MaxValueValidator(3)])
```

```python
# tours/models.py
class Tour(TimeStampedModel):
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=160)
    location = models.CharField(max_length=160)
    duration = models.CharField(max_length=60)
    category = models.CharField(max_length=20, choices=[("Safari", "Safari"), ("Day trip", "Day trip"),
                                                        ("Nature", "Nature"), ("Coast", "Coast")])
    description = models.TextField()
    highlights = ArrayField(models.CharField(max_length=160), default=list, blank=True)  # max 8
    image_url = models.URLField()
    image_alt = models.CharField(max_length=200)
    color_palette = ArrayField(models.CharField(max_length=9), size=3)
    mood = models.CharField(max_length=120, default="Kenya, your way")
    is_featured = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    sort_order = models.IntegerField(default=0)

class TourRequest(TimeStampedModel):
    STATUS = [("new", "New"), ("contacted", "Contacted"), ("awaiting_payment", "Awaiting payment"),
              ("paid", "Paid"), ("declined", "Declined"), ("cancelled", "Cancelled")]
    tour = models.ForeignKey(Tour, null=True, on_delete=models.SET_NULL, related_name="requests")
    tour_title = models.CharField(max_length=160)        # copied at request time
    customer = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="tour_requests")
    contact_name = models.CharField(max_length=120)
    contact_email = models.EmailField(max_length=254)
    contact_phone = models.CharField(max_length=16)
    travel_date = models.DateField()
    group_size = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(30)])
    customer_notes = models.TextField(max_length=1500, blank=True)
    itinerary_details = models.TextField(blank=True)
    admin_notes = models.TextField(blank=True)
    final_amount = models.PositiveIntegerField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS, default="new")
    payment_attempts = models.PositiveSmallIntegerField(default=0, validators=[MaxValueValidator(3)])
```

### 5.6 Shop

```python
# shop/models.py
class ShopProduct(TimeStampedModel):
    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=160)
    description = models.TextField(max_length=4000, blank=True)
    category = models.CharField(max_length=60, blank=True)
    photo_url = models.URLField(blank=True)
    photos = ArrayField(models.URLField(), default=list, blank=True)     # max 8
    lead_time_days = models.PositiveSmallIntegerField(default=7, validators=[MinValueValidator(1), MaxValueValidator(90)])
    active = models.BooleanField(default=True)

class ShopProductOption(TimeStampedModel):
    product = models.ForeignKey(ShopProduct, on_delete=models.CASCADE, related_name="options")
    kind = models.CharField(max_length=10, choices=[("size", "Size"), ("colour", "Colour")])
    label = models.CharField(max_length=60)
    price = models.PositiveIntegerField(default=0)       # KES
    sort_order = models.IntegerField(default=0)
    active = models.BooleanField(default=True)

class ShopSettings(models.Model):
    """Singleton: exactly one row (enforced in code and by a check constraint)."""
    courier_fee = models.PositiveIntegerField(default=500)
    pickup_address = models.TextField(blank=True)
    updated_at = models.DateTimeField(auto_now=True)

class ShopOrder(TimeStampedModel):
    STATUS = [("being_made", "Being made"), ("packed", "Packed"),
              ("dispatched", "Dispatched"), ("delivered", "Delivered")]
    customer = models.ForeignKey(User, on_delete=models.PROTECT, related_name="shop_orders")
    delivery_method = models.CharField(max_length=10, choices=[("pickup", "Pickup"), ("courier", "Courier")])
    subtotal = models.PositiveIntegerField(default=0)
    delivery_fee = models.PositiveIntegerField(default=0)
    total_amount = models.PositiveIntegerField()
    recipient_name = models.CharField(max_length=120)
    recipient_phone = models.CharField(max_length=20)
    delivery_town = models.CharField(max_length=120, blank=True)
    delivery_address = models.TextField(blank=True)
    lead_time_days = models.PositiveSmallIntegerField(default=7)
    status = models.CharField(max_length=12, choices=STATUS, default="being_made")
    tracking_number = models.CharField(max_length=60, blank=True)
    delivered_at = models.DateTimeField(null=True, blank=True)
    return_requested_at = models.DateTimeField(null=True, blank=True)
    return_reason = models.TextField(max_length=1000, blank=True)
    return_resolution = models.CharField(max_length=10, blank=True,
                         choices=[("refund", "Refund"), ("exchange", "Exchange"), ("declined", "Declined")])
    return_closed_at = models.DateTimeField(null=True, blank=True)

class ShopOrderItem(models.Model):
    order = models.ForeignKey(ShopOrder, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(ShopProduct, null=True, on_delete=models.SET_NULL)
    option = models.ForeignKey(ShopProductOption, null=True, on_delete=models.SET_NULL)
    product_name = models.CharField(max_length=160)      # snapshots
    option_label = models.CharField(max_length=60)
    quantity = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(10)])
    unit_price = models.PositiveIntegerField()

class ShopOrderEvent(models.Model):
    order = models.ForeignKey(ShopOrder, on_delete=models.CASCADE, related_name="events")
    event = models.CharField(max_length=200)
    actor = models.ForeignKey(User, null=True, on_delete=models.SET_NULL, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
```

`ShopOrderEvent` is an order timeline. It is separate from `AuditEvent` because customers see it.

### 5.7 Partners

```python
# partners/models.py
class PartnerApplication(TimeStampedModel):
    STATUS = [("draft", "Draft"), ("submitted", "Submitted"), ("approved", "Approved"), ("rejected", "Rejected")]
    applicant = models.ForeignKey(User, on_delete=models.CASCADE, related_name="partner_applications")
    status = models.CharField(max_length=10, choices=STATUS, default="draft")
    current_step = models.PositiveSmallIntegerField(default=1, validators=[MinValueValidator(1), MaxValueValidator(3)])
    first_name = models.CharField(max_length=80, blank=True)
    last_name = models.CharField(max_length=80, blank=True)
    date_of_birth = models.DateField(null=True, blank=True)
    phone = models.CharField(max_length=20, blank=True)
    email = models.EmailField(blank=True)
    car_count = models.PositiveSmallIntegerField(null=True, blank=True, validators=[MinValueValidator(1), MaxValueValidator(10)])
    agreed_to_review = models.BooleanField(default=False)
    submitted_at = models.DateTimeField(null=True, blank=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(User, null=True, blank=True, on_delete=models.SET_NULL, related_name="+")
    review_notes = models.TextField(blank=True)
    class Meta:
        constraints = [models.UniqueConstraint(fields=["applicant"], condition=Q(status__in=["draft", "submitted"]),
                                               name="one_open_partner_application")]

class PartnerCarSubmission(TimeStampedModel):
    application = models.ForeignKey(PartnerApplication, on_delete=models.CASCADE, related_name="cars")
    position = models.PositiveSmallIntegerField(validators=[MinValueValidator(1)])
    manufacturer = models.CharField(max_length=80, blank=True)
    model = models.CharField(max_length=80, blank=True)
    year = models.PositiveSmallIntegerField(null=True, blank=True)
    type = models.CharField(max_length=20, blank=True)
    transmission = models.CharField(max_length=10, blank=True)
    fuel = models.CharField(max_length=10, blank=True)
    seats = models.PositiveSmallIntegerField(null=True, blank=True)
    payout_per_day = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    fuel_consumption = models.CharField(max_length=60, blank=True)
    features = ArrayField(models.CharField(max_length=80), default=list, blank=True)
    description = models.TextField(blank=True)
    images = ArrayField(models.CharField(max_length=500), default=list, blank=True)   # R2 object keys, not URLs
    approved_car = models.OneToOneField(Car, null=True, blank=True, on_delete=models.SET_NULL)
    class Meta:
        unique_together = [("application", "position")]
```

Two changes from today:

- Partner photos are stored as R2 **object keys** in a **private** prefix. Today they sit in the public bucket before approval, which we flagged earlier. On approval, the service copies them to the public car prefix and creates the `Car`.
- Approval runs in one transaction: create `Car` rows, link submissions, set `reviewed_*`, queue emails. Today this is a Postgres function.

### 5.8 Gallery and support

```python
# gallery/models.py
class GalleryEvent(TimeStampedModel):
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    event_date = models.DateField(null=True, blank=True)
    image_url = models.URLField()

# support/models.py
class SupportRequest(TimeStampedModel):
    subject = models.CharField(max_length=200, blank=True)
    category = models.CharField(max_length=60, blank=True)
    message = models.TextField(blank=True)
```

### 5.9 Email outbox

```python
# notifications/models.py
class EmailMessage(TimeStampedModel):
    """New. Every email is written here first, then sent by a job. Gives retries and an audit trail."""
    STATUS = [("queued", "Queued"), ("sent", "Sent"), ("failed", "Failed")]
    idempotency_key = models.CharField(max_length=200, unique=True)   # e.g. "booking:<id>:created:customer"
    to = models.EmailField()
    subject = models.CharField(max_length=255)
    html = models.TextField()
    text = models.TextField(blank=True)
    status = models.CharField(max_length=10, choices=STATUS, default="queued")
    attempts = models.PositiveSmallIntegerField(default=0)
    last_error = models.TextField(blank=True)
    provider_id = models.CharField(max_length=120, blank=True)
    sent_at = models.DateTimeField(null=True, blank=True)
```

---

## 6. Business rules and state machines

These are the rules that today live in Postgres functions, triggers and server actions. Each becomes a method in a `services.py` file, and each transition emits an audit event and an email where the current app does.

**Booking**

```
pending   --payment confirmed-->  confirmed
pending   --payment failed-->     failed
pending   --expires (unpaid)-->   cancelled        (job: expire_unpaid_bookings, every 5 min)
confirmed --cancel-->             cancelled
confirmed --return done-->        completed
cancelled --restore-->            confirmed        (staff only, re-checks availability)
```

- Availability: a car is unavailable for `[pickup_at, return_at)` if it has an overlapping booking in `pending` or `confirmed`, or `available = False`. This replaces the `unavailable_car_ids` RPC and is enforced in a transaction with `select_for_update` on the car, so two customers cannot book the same slot.
- `total_price = days × car.price` (or the partner pricing rules, to be confirmed). `days` is computed from the two timestamps and stored.
- Creating a booking creates a `Payment` in `pending` and starts the M-Pesa STK push.

**Airport pickup**

```
pending_payment --paid-->       requested
pending_payment --failed-->     payment_failed
pending_payment --expires-->    cancelled        (job: close_past_airport_pickups, every 30 min, once one day has passed since arrival)
requested       --accept-->     accepted
accepted        --start-->      in_progress
in_progress     --finish-->     completed
requested       --reject-->     rejected
```

**Wedding request**: `new → contacted → quoted → confirmed` (or `cancelled` or `spam`). A quote sets `quote_amount`; payment attempts are capped at 3.

**Tour request**: `new → contacted → awaiting_payment → paid` (or `declined` or `cancelled`). `reserve_tour_payment` becomes a service method that locks the request row and increments `payment_attempts`, refusing after 3.

**Shop order**: `being_made → packed → dispatched → delivered`. Returns: `return_requested_at` is set by the customer within the return window; staff sets `return_resolution` to `refund`, `exchange` or `declined`, which sets `return_closed_at`.

**Partner application**: `draft → submitted → approved | rejected`. Submit validates personal details, age ≥ 18, the agreement checkbox, the car count, and at least 5 photos per car. Approve is the only path that creates `Car` rows (section 5.7).

**Review**: `pending → approved | rejected`. Only the customer whose booking is `completed` may submit one review per booking. Approval recalculates the car's rating.

---

## 7. Authentication

### 7.1 Session model

- Access token: JWT, 15 minutes, in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie named `cosmara_access`, scoped to `.cosmara.co.ke`.
- Refresh token: opaque, 30 days, rotated on every use, stored hashed in a `RefreshToken` table, in an `HttpOnly` cookie named `cosmara_refresh` restricted to `/api/v1/auth/`.
- Logout revokes the refresh token row.
- The Next.js login wall (`proxy.ts`) checks for the access cookie and calls `/api/v1/auth/me` when it is missing or expired. This replaces the Supabase session check.
- Unsafe methods (POST, PATCH, DELETE) from the browser send an `X-CSRF-Token` header, which must match a non-HttpOnly `cosmara_csrf` cookie. This is needed because cookies are sent automatically.

The package choice is `djangorestframework-simplejwt` for tokens, with our own cookie authentication class. We do not use dj-rest-auth's default views, because the app's flows differ enough that a few small endpoints are clearer than configuration.

### 7.2 Email and password

| Endpoint | Behaviour |
|---|---|
| `POST /auth/signup` | Creates user with a hashed password and `email_verified_at = None`. Sends verification email. Same response whether or not the email exists, to avoid account enumeration. |
| `POST /auth/verify-email` | Token from email, one-time, 24 h expiry. |
| `POST /auth/login` | Email and password. Rate-limited per IP and per email. Returns cookies. |
| `POST /auth/password-reset` | Always returns 200. Sends reset link if the account exists. |
| `POST /auth/password-reset/confirm` | Token and new password. Revokes all refresh tokens. |
| `POST /auth/refresh` | Rotates refresh token, issues new access cookie. |
| `POST /auth/logout` | Revokes refresh token, clears cookies. |
| `GET /auth/me` | Current user, role, and whether they have a partner application or cars. |

Password reset and verification tokens are random, stored hashed, single-use, and sent through the outbox (section 9). These emails replace the ones Supabase sends today.

### 7.3 Google sign-in

Chosen approach: the Next.js app keeps the Google button and obtains a Google ID token, then posts it to the API.

```
Browser -> Google Identity Services -> ID token (JWT signed by Google)
Browser -> POST /api/v1/auth/google  { id_token }
API     -> verify signature, audience (our client ID), issuer, expiry, email_verified = true
API     -> find SocialIdentity(provider=google, provider_uid=sub)
           else find User by verified email and link a new SocialIdentity
           else create User (no password, email_verified_at = now)
API     -> issue cookies (same as login)
```

- Verification uses Google's `google-auth` library against Google's public keys.
- Linking by email only happens when Google says the email is verified, to prevent account takeover.
- A user who signs up with Google can later set a password through the password-reset flow.
- Other providers (Apple, Facebook) are out of scope for now; the model supports them.

We chose this over the full OAuth redirect flow because it keeps the existing button and needs no callback URL on the API. If you prefer the redirect flow, the same `SocialIdentity` model works with `django-allauth`; the choice changes nothing else.

### 7.4 Migrating existing users

Supabase stores passwords as bcrypt hashes in `auth.users.encrypted_password`. Export that column (and `auth.identities`, to know who signed in with Google) through the database, not the Admin API.

- A custom Django password hasher `SupabaseBcryptHasher` verifies the raw bcrypt string. On first successful login it re-hashes to Django's default (PBKDF2 or Argon2) and saves it.
- Users with no password hash are created with `set_unusable_password()`; they sign in with Google or reset their password.
- Migration is run on a copy of the data first. The user count is 24 today, so the risk is low, but the test still matters.

---

## 8. API design

Base path: `https://api.cosmara.co.ke/api/v1/`. JSON only. Errors use one shape: `{"error": {"code": "...", "message": "...", "fields": {...}}}`. Pagination is cursor-based for lists that grow (bookings, orders, requests) and page-based for small catalogues.

The existing app's server actions map to these endpoints. Each "action" in the Next.js code becomes one endpoint, so the frontend change is a URL swap and a response-shape check, not a rewrite.

### 8.1 Public

| Method | Path | Purpose |
|---|---|---|
| GET | `/cars/` | List available cars, filters: type, transmission, fuel, seats, price, date range (availability) |
| GET | `/cars/{id}/` | Car detail with images, reviews (approved only), availability |
| GET | `/cars/{id}/availability/?from=&to=` | Booked windows for the calendar |
| GET | `/cars/categories/{type}/` | Category landing data |
| GET | `/tours/` | Active tours |
| GET | `/tours/{slug}/` | Tour detail |
| GET | `/gallery/` | Gallery events, paginated |
| GET | `/shop/products/` | Active products with options |
| GET | `/shop/products/{slug}/` | Product detail |
| GET | `/shop/settings/` | Courier fee and pickup address |
| GET | `/airport/rates/` | Active airport rates |
| GET | `/reviews/recent/` | Latest approved reviews for the homepage |
| POST | `/support/` | Support request (rate-limited, honeypot field) |
| POST | `/weddings/requests/` | Wedding request (anonymous or signed in) |
| POST | `/tours/requests/` | Tour request |
| POST | `/contact/` | Contact form, goes to the team outbox |

### 8.2 Customer (signed in)

| Method | Path | Purpose |
|---|---|---|
| GET, PATCH | `/me/` | Profile |
| GET | `/me/bookings/` | Own bookings |
| POST | `/bookings/` | Create booking, returns booking and payment instructions |
| POST | `/bookings/{id}/cancel/` | Cancel per policy |
| POST | `/bookings/{id}/pay/` | Re-send STK push (capped by `push_attempts`) |
| GET | `/me/airport-pickups/` | Own pickups |
| POST | `/airport/pickups/` | Create pickup (pending payment) |
| POST | `/airport/pickups/{id}/pay/` | Re-send STK push |
| POST | `/airport/pickups/{id}/cancel/` | Cancel if not started |
| GET | `/me/orders/` | Own shop orders |
| POST | `/shop/orders/` | Place order |
| POST | `/shop/orders/{id}/return/` | Request return |
| POST | `/reviews/` | Submit review for a completed booking |
| GET | `/me/wedding-requests/`, `/me/tour-requests/` | Own requests |
| POST | `/tours/requests/{id}/pay/` | Pay a tour request |
| POST | `/weddings/requests/{id}/pay/` | Pay a wedding quote |

### 8.3 Partner

| Method | Path | Purpose |
|---|---|---|
| GET | `/partner/dashboard/` | Stats: cars, bookings, earned, expected |
| GET | `/partner/cars/` | Own cars with payout vs listed price |
| GET | `/partner/bookings/` | Bookings on own cars: dates, car, status, payout. **No renter name, phone or email.** |
| GET, PUT | `/partner/application/` | Own application (draft editing) |
| PUT | `/partner/application/cars/{position}/` | Save a car step |
| POST | `/partner/application/cars/{position}/images/` | Request presigned upload URLs |
| POST | `/partner/application/submit/` | Validate and submit |

Partners have no endpoint to change or remove listings. That matches the current behaviour (view-only) and is the answer you asked for earlier.

### 8.4 Staff (facilitator and super admin)

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/staff/bookings/` | facilitator+ | All bookings, filters |
| PATCH | `/staff/bookings/{id}/` | facilitator+ | Status change (validated against section 6) |
| POST | `/staff/bookings/` | facilitator+ | Staff-created booking |
| POST | `/staff/bookings/{id}/return/` | facilitator+ | Process car return, fees |
| GET, PATCH | `/staff/reviews/` | facilitator+ | Moderate reviews |
| GET, PATCH | `/staff/airport/pickups/{id}/` | facilitator+ | Accept, start, finish, reject |
| GET, PATCH | `/staff/weddings/{id}/` | facilitator+ | Contact status, quotes |
| GET, PATCH | `/staff/tour-requests/{id}/` | facilitator+ | Status, final amount |
| GET, PATCH | `/staff/shop/orders/{id}/` | facilitator+ | Status, tracking, return resolution |
| GET | `/staff/support/` | facilitator+ | Support inbox |
| GET | `/staff/partner-applications/` | facilitator+ | Read applications |
| PATCH | `/staff/partner-applications/{id}/` | super_admin | Approve (with per-car rental prices) or reject |
| CRUD | `/staff/cars/` | super_admin | Car management, delete (blocked if active bookings) |
| CRUD | `/staff/tours/`, `/staff/gallery/`, `/staff/airport/rates/` | super_admin | Catalogue management |
| CRUD | `/staff/shop/products/`, `/staff/shop/settings/` | super_admin | Shop management |
| PATCH | `/staff/users/{id}/role/` | super_admin | Role changes (writes an audit event) |

### 8.5 Webhooks (no session; signature checked)

| Method | Path | Source |
|---|---|---|
| POST | `/webhooks/mpesa/` | Daraja STK callback. Verified by source IP allowlist and by matching `checkout_request_id` to a pending `Payment`. |
| POST | `/webhooks/paystack/` | Paystack. Verified with HMAC-SHA512 of the body using our secret key. |

Both write to `PaymentEvent` first, then process. A repeated callback finds the `PaymentEvent` already processed and does nothing.

---

## 9. Email and notifications

### 9.1 Outbox pattern

Today `notifyEvent` sends email inline, and a failure after a commitment is logged. In the new design:

1. A service method writes its changes and, in the same transaction, inserts `EmailMessage` rows for every recipient (customer, partner, team copy).
2. A timer job, `send_pending_emails` (every minute), sends queued rows through Resend with the idempotency key stored on the row, so a retry can never double-send.
3. Failures are retried with backoff (1, 5, 30 min), then marked `failed` and shown in the staff dashboard.

This fixes a real weakness: today, an email failure after a database write is only logged, and nothing retries it.

### 9.2 Rules carried over

- Emails are sent only for actions that involve a customer or partner, and for failures after a commitment. Form-validation errors do not send email.
- Every such email also goes to the team inbox (`cosmaragroup@gmail.com`) as a structured copy: event, reference, customer, partner, facts, partner facts.
- Partner emails never include renter name, phone or email. Partner payout is shown to the partner and the team, never to the customer.

### 9.3 Templates

The branded HTML `layout(title, rows, footer, intro)` and `FOOTER` are ported to Django templates, keeping the same markup, so emails look identical. Each event has a template and a plain-text version.

### 9.4 Auth emails

Verification, password reset and welcome emails are written to the same outbox. This replaces Supabase's mailer.

---

## 10. Storage

### 10.1 Buckets and keys

One R2 bucket: `cosmara-media`, served at `images.cosmara.co.ke` through a custom domain (so Cloudflare caches it).

| Prefix | Public | Contents |
|---|---|---|
| `cars/{car_id}/` | yes | Car photos |
| `shop/{product_id}/` | yes | Product photos |
| `gallery/` | yes | Event photos |
| `tours/` | yes | Tour images |
| `partner-submissions/{application_id}/{position}/` | **no** | Partner photos before approval |

Private objects are read through short-lived presigned URLs issued by the API. Public objects are read directly from the CDN.

### 10.2 Upload flow

1. Client asks `POST /…/images/` with file name, size and content type (JPEG, PNG or WebP, max 5 MB).
2. API validates, creates a random object key, and returns a presigned `PUT` URL valid for 5 minutes.
3. Client uploads directly to R2. No file passes through Django.
4. Client confirms by sending the key; the API checks the object exists and its size and type with a HEAD request before saving the key to the record.

### 10.3 Cleanup

- Deleting a car or product removes its prefix in a background job, not inline.
- Abandoned partner uploads (draft application deleted, or no submit after 30 days) are removed by a weekly job.

### 10.4 Cost

Free tier covers 10 GB of storage and the request volume we expect. Egress is free. We'd only pay if storage passes 10 GB, at $0.015 per GB-month.

---

## 11. Scheduled jobs

| Job | Schedule | Does |
|---|---|---|
| `expire_unpaid_bookings` | every 5 min | Pending bookings with no M-Pesa receipt after 30 minutes (`PAYMENT_WINDOW_MINUTES`) move to `failed` with reason "Payment was never received." Replaces the pg_cron job of the same name. |
| `close_past_airport_pickups` | every 30 min | Accepted or in-progress pickups one day (`AIRPORT_CLOSE_AFTER_DAYS`) after arrival move to `completed`. Requested, pending or failed pickups past that point move to `cancelled`, with an admin note saying whether a refund may be due. |
| `send_pending_emails` | every 1 min | Sends the outbox (section 9.1). |
| `recalculate_car_ratings` | nightly | Safety net for the review rating; should match the live value. |
| `cleanup_partner_uploads` | weekly | Section 10.3. |
| `db_backup` | nightly | `pg_dump` → encrypted → R2 backup bucket, 30-day retention. |

Each job is a Django management command with a lock (a row in a `JobRun` table or a Postgres advisory lock) so an overlapping run cannot duplicate work. Each run is logged to Sentry.

The current pg_cron jobs run inside Supabase and survive only while the project exists. Nothing monitors them today, so the new jobs should alert on failure.

---

## 12. Audit trail

There is no audit table in the current system. The design adds one, since you asked about auditing.

`AuditEvent` records who did what, when, to which entity. Written inside the same transaction as the change, from `services.py`, for:

- booking and pickup status changes
- refunds, cancellations and returns
- role changes
- car and price changes
- partner approvals and rejections
- deletions of any record
- staff reads of partner applications (to show who looked at personal data)

It stores IDs and short metadata, never card numbers, M-Pesa phone numbers in full, or passwords. It is read-only in the admin, and rows are never updated or deleted by the app.

If you meant something other than this (for example, the team email copies), tell me and I'll adjust.

---

## 13. Payments

### 13.1 M-Pesa (Daraja STK push)

1. Service creates a `Payment(provider=mpesa, status=pending)` and calls STK push. The returned `CheckoutRequestID` is stored as `provider_reference`.
2. Customer confirms on phone.
3. Daraja calls `/webhooks/mpesa/`. The handler stores a `PaymentEvent`, finds the `Payment` by `CheckoutRequestID`, and in one transaction marks it `paid` (or `failed` with `ResultDesc`), records `MpesaReceiptNumber`, and advances the parent (booking to `confirmed`, pickup to `requested`, and so on).
4. Parent status changes queue emails in the outbox.
5. Retry: `POST …/pay/` re-sends the push, capped by `push_attempts` (the current limit, to be confirmed).

### 13.2 Paystack

Same pattern, using Paystack's reference and HMAC-verified webhook. Used where the app currently uses Paystack.

### 13.3 Money handling

- Amounts are integers (KES) for airport, shop, weddings and tours, and `Decimal` for car bookings, exactly as today.
- Each payment record stores the amount that was requested and the amount that was actually paid, so partial payments and fee changes are visible.
- Refunds are recorded as separate `Payment` rows with `status=refunded` and an audit event. They are not deletions.

### 13.4 Open point

The `payment_failed` and `failed` states are reached on provider failure. The current code also marks payments failed when the customer doesn't respond in time. Confirm whether timeouts should use the same path.

---

## 14. Migration plan

### 14.1 Strategy

Big-bang cutover with a rehearsal, not a live sync. The data is small (24 profiles, 33 cars, 4 bookings, a handful of rows elsewhere), so a short maintenance window is simpler and safer than two-way sync.

### 14.2 Steps

1. **Build** the Django project and models in a branch. Run migrations against an empty database.
2. **Port the permissions**: for each RLS policy in the carhire project, write the matching DRF permission and a test that proves the same user can and cannot do the same thing. This is the most important test set.
3. **Rehearse the data move**: export from Supabase (`pg_dump` of the public schema plus `auth.users` and `auth.identities`), load into a staging Postgres, run the import script, and verify row counts and key totals against Supabase.
4. **Verify passwords**: a sample of 5 test accounts from the export signs in through the new API with the original password.
5. **Frontend**: swap Supabase client calls for API calls behind a small `lib/api` module. Keep response shapes identical so UI code barely changes.
6. **Staging soak**: run the full flow (signup, Google sign-in, booking, STK push in sandbox, email, partner application, shop order) on staging for at least a week.
7. **Cutover window** (planned, low traffic): put the site in maintenance, take a final export, import, run smoke tests, switch DNS and env vars, lift maintenance.
8. **Rollback plan**: Supabase stays intact and read-only for 30 days. If the new system fails badly in the first 48 hours, we switch the frontend back to Supabase and replay writes made in the window (we keep a log of them).

### 14.3 Data import rules

- UUIDs are preserved.
- `profiles` + `auth.users` merge into one `User`.
- Payment columns on each parent table become `Payment` rows, carrying their M-Pesa and Paystack references.
- `reviews.booking_id` unique constraint carries over.
- Partner photos in the public bucket are copied to private prefixes; approved cars keep their public URLs.
- Images are copied from Supabase Storage to R2 with the same file names under the new prefixes, and the URLs in the database are rewritten.

---

## 15. Security

- Secrets in environment files readable only by the service user. Rotate the Supabase service-role key, Resend key, M-Pesa and Paystack keys during cutover. Create a new Resend key for the backend and revoke the old one.
- HTTPS only; HSTS; secure cookies.
- CORS: only `https://cosmara.co.ke` and its staging origin, with credentials allowed.
- Rate limits (DRF throttling, backed by the Postgres cache or a small Redis later) on login, signup, password reset, support, contact, and every public POST.
- Input validation on the server for every field; the existing `lib/partner/validation.ts` rules are ported as the source of truth.
- Honeypot field and minimum fill time on public forms.
- SQL: ORM only, no raw SQL from user input.
- Dependency updates monthly; `pip-audit` in CI.
- Known issues from the current system, fixed by this design:
  - Storage policy lets any signed-in user delete any car image. New: only staff endpoints can delete, and storage keys are checked against the record.
  - Partner photos are public before approval. New: private prefix.
  - Supabase public read of `car-images` bucket. New: public only for approved content.

---

## 16. Testing

- `pytest` with `pytest-django`, factory-boy for fixtures.
- Unit tests for every state machine in section 6 (valid and invalid transitions).
- Permission tests: one per row of the section 4 table and per RLS policy from the migration plan.
- Contract tests: recorded responses from the current app's Supabase calls, replayed against the new API, comparing shapes.
- Payment tests with sandbox credentials, plus fixtures for duplicate and out-of-order webhooks.
- Email tests: every outbox template renders; idempotency key prevents duplicates.
- Load test before cutover: 50 concurrent booking requests against one car, expecting exactly one confirmed.

CI runs on every push: lint (ruff), type check (mypy on `services.py`), tests, `pip-audit`.

---

## 17. Frontend changes

Approximate effort is the number of files that call Supabase today.

| Area | Files (approx.) | Change |
|---|---|---|
| Auth (login, sign-up, Google button, reset, update password) | ~8 | Call `/auth/*` endpoints |
| Login wall `proxy.ts` | 1 | Check cookie, call `/auth/me` |
| Server actions (`lib/actions/*`) | ~12 | Call API client instead of Supabase |
| Services (`lib/services/*`) | ~10 | Call API client |
| Client components with direct queries | ~30 | Call API client |
| Storage uploads (`lib/partner/upload.ts`, admin forms) | ~5 | Presigned upload flow |
| Realtime / subscriptions | to check | Replace with polling or SSE if any exist |

A single `lib/api/client.ts` handles base URL, cookies (`credentials: "include"`), CSRF header, and error shape. Every caller goes through it.

---

## 18. Phases

1. **Foundation**: VPS, Nginx, Postgres, Django project, settings, CI, Sentry, backups. Auth and Google sign-in, password import tested.
2. **Catalogue and public reads**: cars, tours, gallery, shop catalogue, airport rates, reviews. Frontend read paths switched. Contract tests.
3. **Transactions**: bookings, airport pickups, shop orders, weddings, tours, payments and webhooks, outbox emails, scheduled jobs.
4. **Partners and staff**: applications, uploads, approvals, staff screens, audit trail.
5. **Migration rehearsal and cutover**, then 30 days of Supabase on standby.

Each phase ends with its tests green and a manual walkthrough on staging.

---

## 19. Decisions I still need from you

1. Google sign-in via ID token from the existing button (recommended), or full OAuth redirect?
2. Hosting region and VPS size, and monthly budget.
3. Keep Paystack as well as M-Pesa, or M-Pesa only?
4. Partner pricing: does a booking's price come from the car's rental price (`Car.price`) only, or from partner payouts too?
5. Payment timeouts: should a customer who doesn't answer the STK prompt be marked `failed` like a declined payment?
6. What "auditing" should cover (section 12). Is the proposed list right?
7. Keep the `ShopOrderEvent` timeline visible to customers, as today?
8. Retention: how long to keep cancelled bookings, support requests and audit events?

---

## Appendix A: Current objects that move

| Object today | Where it goes |
|---|---|
| Tables (24 public, incl. `profiles`) | Django models, section 5 |
| `auth.users`, `auth.identities` | `User`, `SocialIdentity` |
| RLS policies | DRF permission classes and queryset scoping, section 4 |
| Functions: `is_staff`, `is_super_admin`, `is_shop_staff` | Role checks in permissions |
| Functions: `submit_partner_application`, `review_partner_application` | `partners/services.py` |
| Function: `unavailable_car_ids` | `bookings/selectors.py` |
| Function: `reserve_tour_payment` | `tours/services.py` |
| Function: `sync_car_rating` (trigger) | `reviews/services.py` |
| Function: `set_tours_updated_at` (trigger) | `updated_at` on the model |
| `expire_unpaid_bookings`, `close_past_airport_pickups` (pg_cron) | Management commands and systemd timers |
| Supabase Storage buckets (`car-images`) | R2 bucket, section 10 |
| Supabase Auth emails | Outbox, section 9.4 |
| Resend calls in app code | `notifications/` app, same behaviour |
