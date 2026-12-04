"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  Loader2,
  Mail,
  MessageCircle,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PaystackPaymentDialog } from "@/components/booking/paystack-payment-dialog";
import { AppImage } from "@/components/ui/app-image";
import { useMpesaPayment } from "@/hooks/use-mpesa-payment";
import { uploadTourImage } from "@/lib/upload-image";
import { createClient } from "@/lib/supabase/client";
import {
  getAdminTourData,
  saveTour,
  updateTourRequestDetails,
  updateTourRequestStatus,
  type TourInput,
} from "@/lib/actions/tours";
import type { Tour, TourCategory, TourRequest, TourRequestStatus } from "@/types";

const EMPTY_TOUR: TourInput = {
  slug: "",
  title: "",
  location: "",
  duration: "",
  category: "Safari",
  description: "",
  highlights: [],
  imageUrl: "",
  imageAlt: "",
  colorPalette: ["#526A50", "#A9A16C", "#E8E2CD"],
  mood: "",
  isFeatured: false,
  isActive: true,
  sortOrder: 0,
};

const CATEGORIES: TourCategory[] = ["Safari", "Day trip", "Nature", "Coast"];
const STATUS_LABELS: Record<TourRequestStatus, string> = {
  new: "New request",
  contacted: "Contacted",
  awaiting_payment: "Ready for payment",
  paid: "Paid",
  declined: "Declined",
  cancelled: "Cancelled",
};
const STATUS_STYLES: Record<TourRequestStatus, string> = {
  new: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  contacted: "bg-sky-500/10 text-sky-800 dark:text-sky-300",
  awaiting_payment: "bg-violet-500/10 text-violet-800 dark:text-violet-300",
  paid: "bg-emerald-500/10 text-emerald-800 dark:text-emerald-300",
  declined: "bg-muted text-muted-foreground",
  cancelled: "bg-muted text-muted-foreground",
};

type RequestDraft = {
  itineraryDetails: string;
  adminNotes: string;
  finalAmount: string;
};

function draftFromRequest(request: TourRequest): RequestDraft {
  return {
    itineraryDetails: request.itinerary_details ?? "",
    adminNotes: request.admin_notes ?? "",
    finalAmount: request.final_amount ? String(request.final_amount) : "",
  };
}

function tourInputFromTour(tour: Tour): TourInput {
  return {
    id: tour.id,
    slug: tour.slug,
    title: tour.title,
    location: tour.location,
    duration: tour.duration,
    category: tour.category,
    description: tour.description,
    highlights: tour.highlights,
    imageUrl: tour.image_url,
    imageAlt: tour.image_alt,
    colorPalette: tour.color_palette,
    mood: tour.mood,
    isFeatured: tour.is_featured,
    isActive: tour.is_active,
    sortOrder: tour.sort_order,
  };
}

function formatCurrency(amount: number) {
  return `KSh ${amount.toLocaleString("en-KE")}`;
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, "");
  return digits.startsWith("0") ? `254${digits.slice(1)}` : digits;
}

export function ToursSection({
  initialTours,
  initialRequests,
  initialLoadError,
}: {
  initialTours: Tour[];
  initialRequests: TourRequest[];
  initialLoadError?: string;
}) {
  const [tours, setTours] = useState(initialTours);
  const [requests, setRequests] = useState(initialRequests);
  const [tourForm, setTourForm] = useState<TourInput>(EMPTY_TOUR);
  const [editingTourId, setEditingTourId] = useState<string | null>(null);
  const [savingTour, setSavingTour] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingRequestId, setSavingRequestId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [expandedRequestId, setExpandedRequestId] = useState<string | null>(null);
  const [requestSearch, setRequestSearch] = useState("");
  const [paymentRequest, setPaymentRequest] = useState<TourRequest | null>(null);
  const [paymentPhone, setPaymentPhone] = useState("");
  const [paymentProgressId, setPaymentProgressId] = useState<string | null>(null);
  const payment = useMpesaPayment();

  const drafts = useMemo(
    () => Object.fromEntries(requests.map((request) => [request.id, draftFromRequest(request)])),
    [requests],
  );
  const filteredRequests = useMemo(() => {
    const query = requestSearch.trim().toLowerCase();
    return requests.filter((request) => {
      if (!query) return true;
      return [
        request.id,
        request.contact_name,
        request.contact_email,
        request.contact_phone,
        request.tour_title,
        request.status,
      ].some((value) => value.toLowerCase().includes(query));
    });
  }, [requests, requestSearch]);
  const paymentProgressRequest = requests.find(
    (request) => request.id === paymentProgressId,
  );

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await getAdminTourData();
      setTours(data.tours);
      setRequests(data.requests);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not refresh tour data.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const supabase = createClient();
    const refreshChannel = supabase
      .channel("admin_tours_and_requests")
      .on("postgres_changes", { event: "*", schema: "public", table: "tours" }, () => {
        void refresh();
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "tour_requests" }, () => {
        void refresh();
      })
      .subscribe();

    return () => {
      void refreshChannel.unsubscribe();
    };
  }, [refresh]);

  const updateTourField = <K extends keyof TourInput>(key: K, value: TourInput[K]) => {
    setTourForm((current) => ({ ...current, [key]: value }));
  };

  const submitTour = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingTour(true);
    try {
      const saved = await saveTour(tourForm);
      setTours((current) =>
        [...current.filter((tour) => tour.id !== saved.id), saved].sort(
          (a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title),
        ),
      );
      setTourForm(EMPTY_TOUR);
      setEditingTourId(null);
      toast.success(editingTourId ? "Tour updated." : "Tour created.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save this tour.");
    } finally {
      setSavingTour(false);
    }
  };

  const handleTourImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const imageUrl = await uploadTourImage(file);
      updateTourField("imageUrl", imageUrl);
      toast.success("Tour photo uploaded.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not upload this tour photo.");
    } finally {
      setUploadingImage(false);
    }
  };

  const updateRequest = async (request: TourRequest, readyForPayment: boolean) => {
    const draft = drafts[request.id] ?? draftFromRequest(request);
    setSavingRequestId(request.id);
    try {
      const updated = await updateTourRequestDetails({
        id: request.id,
        itineraryDetails: draft.itineraryDetails,
        adminNotes: draft.adminNotes,
        finalAmount: Number(draft.finalAmount) || 0,
        readyForPayment,
      });
      setRequests((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(
        readyForPayment
          ? "Final details saved. The request is ready for an admin-led payment."
          : "Tour request notes saved.",
      );
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update the tour request.");
    } finally {
      setSavingRequestId(null);
    }
  };

  const changeRequestStatus = async (
    request: TourRequest,
    status: "contacted" | "declined" | "cancelled",
  ) => {
    setSavingRequestId(request.id);
    try {
      const updated = await updateTourRequestStatus(request.id, status);
      setRequests((current) =>
        current.map((item) => (item.id === updated.id ? updated : item)),
      );
      toast.success(`Request marked ${STATUS_LABELS[status].toLowerCase()}.`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update request status.");
    } finally {
      setSavingRequestId(null);
    }
  };

  const contactCustomer = async (
    request: TourRequest,
    method: "email" | "whatsapp" | "call",
  ) => {
    const reference = request.id.slice(0, 8).toUpperCase();
    const message = `Hello ${request.contact_name}, we are following up about your ${request.tour_title} tour request (Ref ${reference}).`;
    const href =
      method === "email"
        ? `mailto:${request.contact_email}?subject=${encodeURIComponent(`Your Cosmara tour request ${reference}`)}&body=${encodeURIComponent(message)}`
        : method === "whatsapp"
          ? `https://wa.me/${normalizePhone(request.contact_phone)}?text=${encodeURIComponent(message)}`
          : `tel:${request.contact_phone}`;
    window.open(href, "_blank", "noopener,noreferrer");
    if (request.status === "new") await changeRequestStatus(request, "contacted");
  };

  const startPayment = () => {
    if (!paymentRequest) return;
    const currentRequest = paymentRequest;
    const requestId = currentRequest.id;
    const phone = paymentPhone;
    setPaymentProgressId(requestId);
    payment.start({
      pollType: "tour",
      phone,
      watch: {
        table: "tour_requests",
        id: requestId,
        statusColumn: "payment_status",
        paidValue: "paid",
        failedValue: "failed",
        reasonColumn: "payment_failure_reason",
        receiptColumn: "mpesa_receipt_number",
        amountColumn: "paid_amount",
      },
      initiate: async () => {
        const response = await fetch("/api/payments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "initiate", kind: "tour", id: requestId, phone }),
        });
        const result = await response.json();
        if (result.success || result.paymentMayBePending) {
          setRequests((current) =>
            current.map((item) =>
              item.id === requestId
                ? {
                    ...item,
                    payment_status: "pending",
                    mpesa_phone: phone,
                    checkout_request_id: result.checkoutRequestId ?? null,
                  }
                : item,
            ),
          );
          setPaymentRequest(null);
          setPaymentPhone("");
          await refresh();
        }
        return {
          success: Boolean(result.success),
          authorizationUrl: typeof result.authorizationUrl === "string" ? result.authorizationUrl : undefined,
          error: result.error ?? null,
          paymentMayBePending: Boolean(result.paymentMayBePending),
        };
      },
      onPaid: async (outcome) => {
        setRequests((current) =>
          current.map((item) =>
            item.id === requestId
              ? {
                  ...item,
                  status: "paid",
                  payment_status: "paid",
                  payment_failure_reason: null,
                  mpesa_receipt_number: outcome.receiptNumber ?? item.mpesa_receipt_number,
                  paid_amount: outcome.amount ?? item.paid_amount,
                }
              : item,
          ),
        );
        toast.success("Tour payment confirmed.");
      },
      onFailed: (outcome) => {
        setRequests((current) =>
          current.map((item) =>
            item.id === requestId
              ? {
                  ...item,
                  payment_status: "failed",
                  payment_failure_reason: outcome.reason ?? item.payment_failure_reason,
                }
              : item,
          ),
        );
        toast.error(outcome.reason ?? "Tour payment failed.");
      },
    });
  };

  const closePaymentProgress = () => {
    payment.reset();
    setPaymentProgressId(null);
  };

  return (
    <section className="space-y-6">
      <PaystackPaymentDialog
        open={payment.phase !== "idle"}
        state={payment.phase === "idle" ? "processing" : payment.phase}
        phone={paymentProgressRequest?.mpesa_phone}
        amount={paymentProgressRequest?.final_amount}
        description="tour"
        message={payment.message}
        receiptNumber={payment.outcome.receiptNumber}
        canDismiss={payment.slow}
        canResend={false}
        onClose={closePaymentProgress}
        onRetry={closePaymentProgress}
      />

      <Card className="overflow-hidden border-border shadow-sm">
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <Compass className="h-5 w-5 text-accent" />
              Tours & Excursions
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage the public tour catalogue and follow each request through to payment.
            </p>
            {initialLoadError && (
              <p className="mt-2 text-sm text-destructive">{initialLoadError}</p>
            )}
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void refresh()}
            disabled={refreshing}
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </div>

        <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(300px,0.9fr)]">
          <div className="space-y-3">
            {tours.length === 0 ? (
              <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No tour experiences configured yet.
              </p>
            ) : (
              tours.map((tour) => (
                <article
                  key={tour.id}
                  className="flex flex-col gap-3 rounded-2xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="relative h-12 w-16 shrink-0 overflow-hidden rounded-xl border border-border">
                      <AppImage
                        src={tour.image_url}
                        alt={tour.image_alt}
                        fill
                        sizes="64px"
                        className="object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-foreground">{tour.title}</p>
                      <p className="text-sm text-muted-foreground">
                        {tour.location} · {tour.category} ·{" "}
                        {tour.is_active ? "Published" : "Hidden"}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingTourId(tour.id);
                        setTourForm(tourInputFromTour(tour));
                      }}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={savingTour}
                      onClick={async () => {
                        setSavingTour(true);
                        try {
                          const saved = await saveTour({
                            ...tourInputFromTour(tour),
                            isActive: !tour.is_active,
                          });
                          setTours((current) =>
                            current.map((item) => (item.id === saved.id ? saved : item)),
                          );
                          toast.success(saved.is_active ? "Tour published." : "Tour hidden.");
                        } catch (error) {
                          toast.error(error instanceof Error ? error.message : "Could not update tour.");
                        } finally {
                          setSavingTour(false);
                        }
                      }}
                    >
                      {tour.is_active ? "Hide" : "Publish"}
                    </Button>
                  </div>
                </article>
              ))
            )}
          </div>

          <form
            onSubmit={submitTour}
            className="space-y-4 rounded-2xl border border-border bg-muted/20 p-4 sm:p-5"
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-semibold text-foreground">
                {editingTourId ? "Edit tour" : "Add a tour"}
              </h3>
              {editingTourId ? (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setEditingTourId(null);
                    setTourForm(EMPTY_TOUR);
                  }}
                >
                  <X className="mr-1 h-4 w-4" />
                  Cancel
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tour-title">Title</Label>
                <Input
                  id="tour-title"
                  value={tourForm.title}
                  onChange={(event) => updateTourField("title", event.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-slug">URL slug</Label>
                <Input
                  id="tour-slug"
                  value={tourForm.slug}
                  onChange={(event) =>
                    updateTourField(
                      "slug",
                      event.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"),
                    )
                  }
                  maxLength={100}
                  placeholder="maasai-mara"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-location">Location</Label>
                <Input
                  id="tour-location"
                  value={tourForm.location}
                  onChange={(event) => updateTourField("location", event.target.value)}
                  maxLength={120}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-duration">Duration label</Label>
                <Input
                  id="tour-duration"
                  value={tourForm.duration}
                  onChange={(event) => updateTourField("duration", event.target.value)}
                  maxLength={80}
                  placeholder="2–3 days"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-category">Category</Label>
                <select
                  id="tour-category"
                  value={tourForm.category}
                  onChange={(event) =>
                    updateTourField("category", event.target.value as TourCategory)
                  }
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground"
                >
                  {CATEGORIES.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tour-description">Description</Label>
                <textarea
                  id="tour-description"
                  rows={3}
                  maxLength={1200}
                  value={tourForm.description}
                  onChange={(event) => updateTourField("description", event.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tour-highlights">Highlights (one per line)</Label>
                <textarea
                  id="tour-highlights"
                  rows={3}
                  value={tourForm.highlights.join("\n")}
                  onChange={(event) =>
                    updateTourField(
                      "highlights",
                      event.target.value.split("\n").map((item) => item.trim()).filter(Boolean),
                    )
                  }
                  className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground"
                  required
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tour-image-file">Tour photo</Label>
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <input
                    id="tour-image-file"
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploadingImage}
                    onChange={(event) => {
                      void handleTourImage(event.target.files?.[0]);
                      event.currentTarget.value = "";
                    }}
                    className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-accent/10 file:px-4 file:py-2 file:text-xs file:font-semibold file:text-accent"
                  />
                  {uploadingImage && (
                    <span className="inline-flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Uploading…
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">
                  JPEG, PNG, WebP or GIF, up to 5 MB. Or provide an existing public image URL.
                </p>
                <Input
                  aria-label="Tour image URL"
                  value={tourForm.imageUrl}
                  onChange={(event) => updateTourField("imageUrl", event.target.value)}
                  placeholder="Uploaded image URL or /tours/photo.jpg"
                  required
                />
                {tourForm.imageUrl && (
                  <div className="relative mt-2 h-36 overflow-hidden rounded-xl border border-border">
                    <AppImage
                      src={tourForm.imageUrl}
                      alt={tourForm.imageAlt || "Tour photo preview"}
                      fill
                      sizes="(max-width: 640px) 100vw, 600px"
                      className="object-cover"
                    />
                  </div>
                )}
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="tour-image-alt">Image description</Label>
                <Input
                  id="tour-image-alt"
                  value={tourForm.imageAlt}
                  onChange={(event) => updateTourField("imageAlt", event.target.value)}
                  maxLength={240}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-mood">Palette name</Label>
                <Input
                  id="tour-mood"
                  value={tourForm.mood}
                  onChange={(event) => updateTourField("mood", event.target.value)}
                  maxLength={60}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-palette">Palette hex colours</Label>
                <Input
                  id="tour-palette"
                  value={tourForm.colorPalette.join(", ")}
                  onChange={(event) =>
                    updateTourField(
                      "colorPalette",
                      event.target.value.split(",").map((color) => color.trim()),
                    )
                  }
                  placeholder="#526A50, #A9A16C, #E8E2CD"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="tour-sort-order">Display order</Label>
                <Input
                  id="tour-sort-order"
                  type="number"
                  min={0}
                  max={10000}
                  step={1}
                  value={tourForm.sortOrder}
                  onChange={(event) => updateTourField("sortOrder", Number(event.target.value))}
                  required
                />
              </div>
              <label className="flex items-center gap-2 self-end pb-2 text-sm text-foreground">
                <input
                  type="checkbox"
                  checked={tourForm.isFeatured}
                  onChange={(event) => updateTourField("isFeatured", event.target.checked)}
                  className="h-4 w-4 accent-primary"
                />
                Feature on tour page
              </label>
            </div>
            <Button type="submit" className="w-full" disabled={savingTour}>
              {savingTour ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : editingTourId ? (
                <Save className="mr-2 h-4 w-4" />
              ) : (
                <Plus className="mr-2 h-4 w-4" />
              )}
              {savingTour ? "Saving…" : editingTourId ? "Save tour" : "Create tour"}
            </Button>
          </form>
        </div>
      </Card>

      <Card className="overflow-hidden border-border shadow-sm">
        <div className="flex flex-col gap-4 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-bold text-foreground">
              <CalendarDays className="h-5 w-5 text-accent" />
              Tour Requests
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {requests.length} total · {requests.filter((request) => request.status === "new").length} new ·{" "}
              {requests.filter((request) => request.status === "awaiting_payment").length} ready for payment
            </p>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={requestSearch}
              onChange={(event) => setRequestSearch(event.target.value)}
              placeholder="Search customer or tour"
              aria-label="Search tour requests"
              className="pl-9"
            />
          </label>
        </div>
        <div className="space-y-4 p-4 sm:p-6">
          {filteredRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-border px-5 py-12 text-center">
              <Compass className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
              <h3 className="font-semibold text-foreground">
                {requests.length ? "No requests match this search" : "No tour requests yet"}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Requests submitted from the public tours page will appear here.
              </p>
            </div>
          ) : (
            filteredRequests.map((request) => {
              const expanded = expandedRequestId === request.id;
              const draft = drafts[request.id] ?? draftFromRequest(request);
              const locked =
                request.status === "paid" ||
                request.status === "declined" ||
                request.status === "cancelled" ||
                request.payment_status === "pending" ||
                request.payment_status === "paid";
              const busy = savingRequestId === request.id;

              return (
                <article key={request.id} className="overflow-hidden rounded-2xl border border-border">
                  <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-bold text-foreground">{request.tour_title}</h3>
                        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLES[request.status]}`}>
                          {STATUS_LABELS[request.status]}
                        </span>
                        {request.payment_status === "failed" && (
                          <span className="rounded-full bg-destructive/10 px-2.5 py-1 text-xs font-semibold text-destructive">
                            Payment failed
                          </span>
                        )}
                      </div>
                      <p className="mt-1 truncate text-sm text-muted-foreground">
                        {request.contact_name} · {request.contact_email} · {request.contact_phone}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {new Date(`${request.travel_date}T12:00:00`).toLocaleDateString("en-KE", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="h-3.5 w-3.5" />
                          {request.group_size} traveller{request.group_size === 1 ? "" : "s"}
                        </span>
                        <span>Ref {request.id.slice(0, 8).toUpperCase()}</span>
                        {request.final_amount ? (
                          <span className="font-semibold text-foreground">
                            {formatCurrency(request.final_amount)}
                          </span>
                        ) : null}
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      {request.status !== "paid" && request.status !== "declined" && request.status !== "cancelled" && (
                        <>
                          <Button type="button" size="sm" variant="outline" onClick={() => void contactCustomer(request, "email")} aria-label={`Email ${request.contact_name}`}>
                            <Mail className="h-4 w-4" />
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => void contactCustomer(request, "whatsapp")} aria-label={`WhatsApp ${request.contact_name}`}>
                            <MessageCircle className="h-4 w-4" />
                          </Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => void contactCustomer(request, "call")} aria-label={`Call ${request.contact_name}`}>
                            <Phone className="h-4 w-4" />
                          </Button>
                        </>
                      )}
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        aria-expanded={expanded}
                        onClick={() => setExpandedRequestId(expanded ? null : request.id)}
                      >
                        {expanded ? <ChevronUp className="mr-1 h-4 w-4" /> : <ChevronDown className="mr-1 h-4 w-4" />}
                        {expanded ? "Hide" : "Details"}
                      </Button>
                    </div>
                  </div>

                  {expanded && (
                    <div className="grid gap-5 border-t border-border bg-muted/20 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.75fr)] sm:p-5">
                      <div className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Customer email</p>
                            <a className="mt-1 block break-all text-sm text-accent hover:underline" href={`mailto:${request.contact_email}`}>{request.contact_email}</a>
                          </div>
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Contact phone</p>
                            <a className="mt-1 block text-sm text-accent hover:underline" href={`tel:${request.contact_phone}`}>{request.contact_phone}</a>
                          </div>
                        </div>
                        {request.customer_notes && (
                          <div>
                            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">Customer trip notes</p>
                            <p className="whitespace-pre-wrap rounded-xl bg-background p-3 text-sm text-foreground">{request.customer_notes}</p>
                          </div>
                        )}
                        {request.payment_failure_reason && (
                          <p className="rounded-xl bg-destructive/10 p-3 text-sm text-destructive">
                            {request.payment_failure_reason}
                          </p>
                        )}
                        {request.mpesa_receipt_number && (
                          <p className="rounded-xl bg-emerald-500/10 p-3 text-sm text-emerald-800 dark:text-emerald-300">
                            M-Pesa receipt {request.mpesa_receipt_number} ·{" "}
                            {formatCurrency(Number(request.paid_amount ?? request.final_amount ?? 0))}
                          </p>
                        )}
                      </div>
                      <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
                        <h4 className="font-semibold text-foreground">Agree the final details</h4>
                        <p className="text-xs leading-5 text-muted-foreground">
                          Contact the customer to align the itinerary and amount. Only mark ready once all details are agreed.
                        </p>
                        <div className="space-y-1.5">
                          <Label htmlFor={`tour-plan-${request.id}`}>Agreed itinerary / arrangements</Label>
                          <textarea
                            id={`tour-plan-${request.id}`}
                            rows={4}
                            maxLength={5000}
                            disabled={locked}
                            value={draft.itineraryDetails}
                            onChange={(event) =>
                              setRequests((current) =>
                                current.map((item) =>
                                  item.id === request.id
                                    ? { ...item, itinerary_details: event.target.value }
                                    : item,
                                ),
                              )
                            }
                            className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground disabled:opacity-60"
                            placeholder="Dates, route, inclusions, meeting points, accommodation, exclusions…"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`tour-amount-${request.id}`}>Final agreed amount (KES)</Label>
                          <Input
                            id={`tour-amount-${request.id}`}
                            type="number"
                            min={1}
                            step={1}
                            disabled={locked}
                            value={draft.finalAmount}
                            onChange={(event) =>
                              setRequests((current) =>
                                current.map((item) =>
                                  item.id === request.id
                                    ? { ...item, final_amount: event.target.value ? Number(event.target.value) : null }
                                    : item,
                                ),
                              )
                            }
                            placeholder="Agreed total"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor={`tour-admin-notes-${request.id}`}>Internal notes (not sent to customer)</Label>
                          <textarea
                            id={`tour-admin-notes-${request.id}`}
                            rows={2}
                            maxLength={3000}
                            disabled={locked}
                            value={draft.adminNotes}
                            onChange={(event) =>
                              setRequests((current) =>
                                current.map((item) =>
                                  item.id === request.id
                                    ? { ...item, admin_notes: event.target.value }
                                    : item,
                                ),
                              )
                            }
                            className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground disabled:opacity-60"
                          />
                        </div>
                        {!locked && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            <Button type="button" variant="outline" disabled={busy} onClick={() => void updateRequest(request, false)}>
                              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                              Save progress
                            </Button>
                            <Button type="button" disabled={busy} onClick={() => void updateRequest(request, true)}>
                              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Check className="mr-2 h-4 w-4" />}
                              Save & ready
                            </Button>
                          </div>
                        )}
                        {request.status === "awaiting_payment" &&
                          request.payment_status !== "pending" &&
                          request.payment_status !== "paid" &&
                          request.payment_attempts < 3 && (
                            <Button
                              type="button"
                              className="w-full"
                              onClick={() => {
                                setPaymentRequest(request);
                                setPaymentPhone(request.contact_phone);
                              }}
                            >
                              Initiate M-Pesa payment · {formatCurrency(request.final_amount ?? 0)}
                            </Button>
                          )}
                        {request.payment_attempts >= 3 && request.payment_status !== "paid" && (
                          <p className="text-xs text-destructive">
                            Payment attempt limit reached. Resolve this request with the customer before proceeding.
                          </p>
                        )}
                        {!locked && (
                          <div className="flex justify-end gap-2 border-t border-border pt-3">
                            {request.status !== "contacted" && (
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                disabled={busy}
                                onClick={() => void changeRequestStatus(request, "contacted")}
                              >
                                Mark contacted
                              </Button>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={busy}
                              onClick={() => void changeRequestStatus(request, "declined")}
                            >
                              Decline request
                            </Button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </Card>

      <Dialog.Root
        open={paymentRequest !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPaymentRequest(null);
            setPaymentPhone("");
          }
        }}
      >
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-[70] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-border bg-card p-6 shadow-2xl sm:p-8">
            <Dialog.Close className="absolute right-4 top-4 rounded-full p-2 text-muted-foreground hover:bg-muted" aria-label="Close payment dialog">
              <X className="h-5 w-5" />
            </Dialog.Close>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-accent">Admin-led payment</p>
            <Dialog.Title className="mt-2 pr-8 font-display text-2xl font-semibold text-foreground">
              Send M-Pesa prompt
            </Dialog.Title>
            <Dialog.Description className="mt-2 text-sm leading-6 text-muted-foreground">
              Confirm the agreed total and the customer&apos;s M-Pesa number before initiating payment.
            </Dialog.Description>
            {paymentRequest && (
              <div className="mt-5 rounded-2xl bg-muted/40 p-4 text-sm">
                <p className="font-semibold text-foreground">{paymentRequest.tour_title}</p>
                <p className="mt-1 text-muted-foreground">{paymentRequest.contact_name}</p>
                <p className="mt-2 font-bold text-foreground">{formatCurrency(paymentRequest.final_amount ?? 0)}</p>
              </div>
            )}
            <div className="mt-5 space-y-2">
              <Label htmlFor="tour-payment-phone">Customer M-Pesa number</Label>
              <Input
                id="tour-payment-phone"
                type="tel"
                autoComplete="tel"
                value={paymentPhone}
                onChange={(event) => setPaymentPhone(event.target.value)}
                placeholder="07XX XXX XXX"
                required
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setPaymentRequest(null)}>
                Cancel
              </Button>
              <Button type="button" onClick={startPayment} disabled={!paymentPhone.trim()}>
                Send payment prompt
              </Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </section>
  );
}
