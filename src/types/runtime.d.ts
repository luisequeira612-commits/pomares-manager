interface Window {
 PM_ATTENDANCE: Readonly<{
  capacityDemandFactor: (capacity: number | string | boolean | null | undefined, baseCapacity: number | string | boolean | null | undefined, exponent: number | string | boolean | null | undefined) => number;
  ticketDemandFactor: (ticketPrice: number | string | boolean | null | undefined) => number;
  clubPopularityFactor: (popularity: number | string | boolean | null | undefined) => number;
 }>;
}
declare var PM_ATTENDANCE: Window["PM_ATTENDANCE"];
