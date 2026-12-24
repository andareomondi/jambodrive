"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { reviewPartnerApplication } from "@/lib/actions/partner";
import type { PartnerApplication, PartnerCarSubmission } from "@/lib/partner/types";
import { runCustomerAction } from "@/lib/actions/run-customer-action";

export type AdminPartnerApplication = PartnerApplication & { cars: PartnerCarSubmission[] };

const STATUS_LABEL: Record<PartnerApplication["status"], string> = {
  draft: "Draft",
  submitted: "Awaiting review",
  approved: "Approved",
  rejected: "Rejected",
};

export function PartnerApplicationsSection({
  applications,
  loadError,
}: {
  applications: AdminPartnerApplication[];
  loadError?: string;
}) {
  const router = useRouter();
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  async function decide(application: AdminPartnerApplication, decision: "approve" | "reject") {
    setBusyId(application.id);
    const priceMap: Record<string, number> = {};
    for (const car of application.cars) {
      const raw = prices[car.id] ?? String(car.payout_per_day ?? "");
      const value = Number(raw);
      if (decision === "approve" && (!value || value <= 0)) {
        toast.error(`Set a rental price for car ${car.position}.`);
        setBusyId(null);
        return;
      }
      priceMap[car.id] = value;
    }
    const result = await runCustomerAction(() =>
      reviewPartnerApplication({
        applicationId: application.id,
        decision,
        prices: priceMap,
        notes: notes[application.id] ?? "",
      }),
    );
    setBusyId(null);
    if (result) {
      toast.success(decision === "approve" ? `Approved. ${result.carsListed} car(s) listed for hire.` : "Application rejected.");
      router.refresh();
    }
  }

  return (
    <section className="mx-auto mt-6 w-full max-w-7xl space-y-4 px-4 sm:px-6 lg:px-8">
      <h2 className="text-2xl font-semibold">Car partner applications</h2>
      {loadError ? <p className="text-sm text-destructive">{loadError}</p> : null}
      {!loadError && applications.length === 0 ? (
        <p className="text-sm text-muted-foreground">No partner applications submitted yet.</p>
      ) : null}
      {applications.map((application) => {
        const reviewable = application.status === "submitted";
        return (
          <Card key={application.id} className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-semibold">
                  {application.first_name} {application.last_name}
                </p>
                <p className="text-sm text-muted-foreground">
                  {application.email} · {application.phone} · Ref {application.id.slice(0, 8).toUpperCase()}
                </p>
              </div>
              <span className="rounded-full border px-3 py-1 text-xs font-semibold">{STATUS_LABEL[application.status]}</span>
            </div>

            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="p-2">Car</th>
                    <th className="p-2">Type</th>
                    <th className="p-2">Gearbox / fuel</th>
                    <th className="p-2">Photos</th>
                    <th className="p-2">Partner payout / day</th>
                    <th className="p-2">Rental price / day (KSh)</th>
                  </tr>
                </thead>
                <tbody>
                  {application.cars.map((car) => (
                    <tr key={car.id} className="border-t">
                      <td className="p-2">
                        {car.year} {car.manufacturer} {car.model}
                      </td>
                      <td className="p-2 capitalize">{car.type}</td>
                      <td className="p-2 capitalize">
                        {car.transmission} / {car.fuel}
                      </td>
                      <td className="p-2">{car.images.length}</td>
                      <td className="p-2">KSh {car.payout_per_day?.toLocaleString("en-KE")}</td>
                      <td className="p-2">
                        <Input
                          type="number"
                          min={1}
                          className="w-32"
                          disabled={!reviewable}
                          placeholder={String(car.payout_per_day ?? "")}
                          value={prices[car.id] ?? ""}
                          onChange={(e) => setPrices((current) => ({ ...current, [car.id]: e.target.value }))}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {reviewable ? (
              <div className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium" htmlFor={`notes-${application.id}`}>
                    Note to the partner (optional, sent by email)
                  </label>
                  <textarea
                    id={`notes-${application.id}`}
                    rows={2}
                    className="flex w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm"
                    value={notes[application.id] ?? ""}
                    onChange={(e) => setNotes((current) => ({ ...current, [application.id]: e.target.value }))}
                  />
                </div>
                <Button variant="destructive" disabled={busyId === application.id} onClick={() => decide(application, "reject")}>
                  Reject
                </Button>
                <Button disabled={busyId === application.id} onClick={() => decide(application, "approve")}>
                  Approve and list cars
                </Button>
              </div>
            ) : application.review_notes ? (
              <p className="text-sm text-muted-foreground">Note: {application.review_notes}</p>
            ) : null}
          </Card>
        );
      })}
    </section>
  );
}
