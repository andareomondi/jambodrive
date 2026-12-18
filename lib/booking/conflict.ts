/** Matches the message raised by the database rule that stops overlapping bookings for one car. */
export const CAR_ALREADY_BOOKED_MESSAGE =
  "This car is already booked for those dates. Choose another car or different dates.";

/** Turns a booking insert/update error into a message a customer can act on. */
export function bookingErrorMessage(
  error: { message?: string } | null | undefined,
  fallback: string,
): string {
  if (error?.message?.includes("CAR_ALREADY_BOOKED"))
    return CAR_ALREADY_BOOKED_MESSAGE;
  return error?.message ?? fallback;
}
