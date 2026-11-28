import { describe, expect, it } from "vitest";
import { peakUsage, withBuffer } from "@/lib/services/availability";

const d = (day: string) => new Date(`${day}T00:00:00.000Z`);
const b = (start: string, end: string, quantity: number) => ({ startDate: d(start), endDate: d(end), quantity });

describe("occupation du stock", () => {
  it("ignore les réservations hors période et compte les jours inclus", () => {
    const bookings = [b("2027-06-01", "2027-06-09", 5), b("2027-06-10", "2027-06-12", 2), b("2027-06-16", "2027-06-20", 7)];
    expect(peakUsage(bookings, d("2027-06-12"), d("2027-06-15"))).toBe(2);
    expect(peakUsage(bookings, d("2027-06-13"), d("2027-06-15"))).toBe(0);
  });
  it("n'additionne pas des réservations qui ne se chevauchent pas entre elles", () => {
    const bookings = [b("2027-06-01", "2027-06-02", 1), b("2027-06-05", "2027-06-06", 1)];
    expect(peakUsage(bookings, d("2027-06-01"), d("2027-06-06"))).toBe(1);
  });
  it("additionne les réservations simultanées et trouve le pic en milieu de période", () => {
    const bookings = [b("2027-06-01", "2027-06-10", 2), b("2027-06-04", "2027-06-05", 3), b("2027-06-05", "2027-06-08", 1)];
    expect(peakUsage(bookings, d("2027-06-01"), d("2027-06-10"))).toBe(6);
    expect(peakUsage(bookings, d("2027-06-06"), d("2027-06-10"))).toBe(3);
  });
  it("élargit la période du tampon", () => {
    expect(withBuffer(d("2027-06-10"), d("2027-06-12"), 1)).toEqual({ start: d("2027-06-09"), end: d("2027-06-13") });
  });
});
