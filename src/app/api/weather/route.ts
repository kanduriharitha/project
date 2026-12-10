import { NextRequest, NextResponse } from "next/server";
import { fetchOpenMeteoWeather } from "@/lib/services/weatherService";
import type { GeoLocation } from "@/types";

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const latParam = searchParams.get("lat");
  const lngParam = searchParams.get("lng");
  const name = searchParams.get("name") || "Selected Location";
  const district = searchParams.get("district") || "Andhra Pradesh";

  const lat = Number(latParam);
  const lng = Number(lngParam);

  if (
    latParam === null ||
    lngParam === null ||
    Number.isNaN(lat) ||
    Number.isNaN(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return NextResponse.json(
      { error: "Valid latitude and longitude query parameters are required." },
      { status: 400 }
    );
  }

  const location: GeoLocation = { name, district, lat, lng };
  const snapshot = await fetchOpenMeteoWeather(location);
  return NextResponse.json(snapshot, { status: 200 });
}
