"use client";

import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MapPin, Loader2, Navigation, CheckCircle2 } from "lucide-react";
import { LocationPickerMap } from "@/components/map/LocationPickerMap";
import { reverseGeocode } from "@/utils/geocoding";
import { toast } from "@/hooks/use-toast";

interface LocationPickerProps {
  address: string;
  area?: string;
  city: string;
  state: string;
  zipCode: string;
  country?: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  } | null;
  onAddressChange: (address: string) => void;
  onAreaChange?: (area: string) => void;
  onCityChange: (city: string) => void;
  onStateChange: (state: string) => void;
  onZipCodeChange: (zipCode: string) => void;
  onCountryChange?: (country: string) => void;
  onCoordinatesChange: (coords: {
    latitude: number;
    longitude: number;
  }) => void;
}

export function LocationPicker({
  address,
  area = "",
  city,
  state,
  zipCode,
  country = "",
  coordinates,
  onAddressChange,
  onAreaChange,
  onCityChange,
  onStateChange,
  onZipCodeChange,
  onCountryChange,
  onCoordinatesChange,
}: LocationPickerProps) {
  const [isDetecting, setIsDetecting] = useState(false);
  const [isReverseGeocoding, setIsReverseGeocoding] = useState(false);
  const [locationStatus, setLocationStatus] = useState<
    "idle" | "success" | "error"
  >("idle");
  const [statusMessage, setStatusMessage] = useState("");

  // Helper: apply address data from a geocode result to all fields at once.
  // Street Address and Area / Locality are intentionally NOT auto-filled —
  // the user must type those manually so they are always accurate.
  const applyGeocodedAddress = useCallback(
    (addr: {
      street?: string;
      area?: string;
      city?: string;
      state?: string;
      zipCode?: string;
      country?: string;
    }) => {
      // Only fill city, state, postcode and country from geocoding.
      // Street and area are left for the user to enter manually.
      onCityChange(addr.city ?? "");
      onStateChange(addr.state ?? "");
      onZipCodeChange(addr.zipCode ?? "");
      if (onCountryChange) onCountryChange(addr.country ?? "");
    },
    [
      onCityChange,
      onStateChange,
      onZipCodeChange,
      onCountryChange,
    ],
  );

  // Handle map click — set coordinates and reverse-geocode to fill address fields
  const handleMapLocationSelect = useCallback(
    async (coords: { latitude: number; longitude: number }) => {
      onCoordinatesChange(coords);
      setIsReverseGeocoding(true);
      setLocationStatus("idle");
      try {
        const result = await reverseGeocode(coords.latitude, coords.longitude);
        if (result) {
          applyGeocodedAddress(result);
          setLocationStatus("success");
          setStatusMessage("Location pinned from map");
          toast({
            title: "Location updated",
            description: "Address fields filled from map selection.",
          });
        }
      } catch (err) {
        console.error("Reverse geocode on map click failed:", err);
      } finally {
        setIsReverseGeocoding(false);
      }
    },
    [onCoordinatesChange, applyGeocodedAddress],
  );

  // Safely parse coordinates to numbers and validate before using toFixed
  const parsedLat =
    coordinates?.latitude != null ? Number(coordinates.latitude) : NaN;
  const parsedLng =
    coordinates?.longitude != null ? Number(coordinates.longitude) : NaN;
  const hasValidCoordinates =
    Number.isFinite(parsedLat) && Number.isFinite(parsedLng);

  const detectCurrentLocation = async () => {
    setIsDetecting(true);
    setLocationStatus("idle");
    setStatusMessage("");

    if (!navigator.geolocation) {
      toast({
        title: "Geolocation not supported",
        description:
          "Your browser does not support geolocation. Please enter your address manually.",
        variant: "destructive",
      });
      setIsDetecting(false);
      return;
    }

    try {
      const position = await new Promise<GeolocationPosition>(
        (resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 0,
          });
        },
      );

      const { latitude, longitude, accuracy } = position.coords;

      console.warn(
        `[LocationPicker] GPS acquired: ${latitude}, ${longitude} (accuracy: ${Math.round(accuracy)}m)`,
      );

      // 1. Set coordinates immediately
      onCoordinatesChange({ latitude, longitude });

      // 2. Reverse geocode to fill address fields
      try {
        const result = await reverseGeocode(latitude, longitude);
        if (result) {
          applyGeocodedAddress(result);
          setLocationStatus("success");
          setStatusMessage(
            `Location detected (±${Math.round(accuracy)}m accuracy)`,
          );
          toast({
            title: "Location detected",
            description:
              "Your GPS location was found and address fields have been filled.",
          });
        } else {
          // Coordinates captured but reverse geocode returned nothing
          setLocationStatus("success");
          setStatusMessage("Coordinates saved. Fill in address manually.");
          toast({
            title: "Coordinates saved",
            description:
              "GPS location captured but address could not be determined. Please fill address fields manually.",
          });
        }
      } catch (geoErr) {
        console.error("[LocationPicker] Reverse geocode failed:", geoErr);
        setLocationStatus("success");
        setStatusMessage("Coordinates saved. Address lookup failed.");
        toast({
          title: "Coordinates saved",
          description:
            "GPS coordinates were saved but address lookup failed. Please enter your address manually.",
        });
      }
    } catch (error) {
      const geoError = error as GeolocationPositionError;
      let msg: string;

      switch (geoError?.code) {
        case 1: // PERMISSION_DENIED
          msg =
            "Location permission denied. Please allow location access in your browser settings and try again.";
          break;
        case 2: // POSITION_UNAVAILABLE
          msg =
            "Your location could not be determined. Please check your device's location settings or enter the address manually.";
          break;
        case 3: // TIMEOUT
          msg =
            "Location detection timed out. Please try again or enter your address manually.";
          break;
        default:
          msg =
            "Failed to detect location. Please enter your address manually.";
      }

      console.error("[LocationPicker] Geolocation error:", geoError);
      setLocationStatus("error");
      setStatusMessage(msg);
      toast({
        title: "Location detection failed",
        description: msg,
        variant: "destructive",
      });
    } finally {
      setIsDetecting(false);
    }
  };

  const geocodeAddress = async () => {
    if (!address || !city || !state) {
      toast({
        title: "Incomplete address",
        description:
          "Please enter at least street address, city, and state to get coordinates.",
        variant: "destructive",
      });
      return;
    }

    setIsDetecting(true);
    setLocationStatus("idle");
    setStatusMessage("");

    try {
      // Build full address with all available parts including country
      const addressParts = [address];
      if (area) addressParts.push(area);
      addressParts.push(city, state);
      if (zipCode) addressParts.push(zipCode);
      if (country) addressParts.push(country);

      const fullAddress = addressParts.join(", ").trim();

      console.warn(
        "[LocationPicker] Forward geocoding address:",
        fullAddress,
      );

      const response = await fetch(
        `/api/geocode/forward?address=${encodeURIComponent(fullAddress)}`,
      );

      const data = await response.json();

      if (response.ok && data.success && data.coordinates) {
        onCoordinatesChange({
          latitude: data.coordinates.latitude,
          longitude: data.coordinates.longitude,
        });
        // Also normalise address fields from Nominatim's parsed response
        if (data.address) {
          applyGeocodedAddress(data.address);
        }
        setLocationStatus("success");
        setStatusMessage("Coordinates found from address");
        toast({
          title: "Location found",
          description: `Coordinates updated successfully for "${city}, ${state}".`,
        });
      } else if (response.status === 404) {
        // Nominatim returned no results — try a simplified query
        console.warn(
          "[LocationPicker] No results for full address, trying simplified query...",
        );
        const simpleAddress = [city, state, country || "India"].join(", ");
        const retryResponse = await fetch(
          `/api/geocode/forward?address=${encodeURIComponent(simpleAddress)}`,
        );
        const retryData = await retryResponse.json();

        if (
          retryResponse.ok &&
          retryData.success &&
          retryData.coordinates
        ) {
          onCoordinatesChange({
            latitude: retryData.coordinates.latitude,
            longitude: retryData.coordinates.longitude,
          });
          // Partially fill whatever Nominatim returned at city level
          if (retryData.address) applyGeocodedAddress(retryData.address);
          setLocationStatus("success");
          setStatusMessage(
            "Approximate location found (city-level). Refine by clicking the map.",
          );
          toast({
            title: "Approximate location found",
            description:
              "Exact address not found, but city-level coordinates were set. Click on the map to refine.",
          });
        } else {
          setLocationStatus("error");
          setStatusMessage(
            "Could not find coordinates for this address. Try a simpler address or click on the map.",
          );
          toast({
            title: "Address not found",
            description:
              "Could not find coordinates for this address. Try simplifying the address or use the map to set your location.",
            variant: "destructive",
          });
        }
      } else {
        const errorMsg =
          data.error || "Failed to get coordinates. Please try again.";
        setLocationStatus("error");
        setStatusMessage(errorMsg);
        toast({
          title: "Geocoding failed",
          description: errorMsg,
          variant: "destructive",
        });
      }
    } catch (error) {
      console.error("[LocationPicker] Geocode error:", error);
      setLocationStatus("error");
      setStatusMessage("Network error. Check your connection and try again.");
      toast({
        title: "Connection error",
        description:
          "Failed to reach geocoding service. Please check your internet connection.",
        variant: "destructive",
      });
    } finally {
      setIsDetecting(false);
    }
  };

  // Prepare safe display strings for coordinates to avoid unexpected runtime errors
  const getSafeFixed = (val: unknown, digits = 6) => {
    try {
      const n = Number(val);
      if (Number.isFinite(n)) return n.toFixed(digits);
    } catch (e) {
      // fallthrough
    }
    return "—";
  };

  const displayLat = getSafeFixed(parsedLat, 6);
  const displayLng = getSafeFixed(parsedLng, 6);

  return (
    <div className="space-y-4 border border-border rounded-lg p-3 sm:p-4 bg-muted/50">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <Label className="text-base sm:text-lg font-semibold text-foreground flex items-center gap-2">
          <MapPin className="w-5 h-5 shrink-0" />
          Business Location
        </Label>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={detectCurrentLocation}
          disabled={isDetecting}
          className="gap-2 w-full sm:w-auto"
        >
          {isDetecting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Detecting...
            </>
          ) : (
            <>
              <Navigation className="w-4 h-4" />
              Use Current Location
            </>
          )}
        </Button>
      </div>

      <div>
        <Label htmlFor="businessAddress">Street Address *</Label>
        <Input
          id="businessAddress"
          value={address}
          onChange={(e) => onAddressChange(e.target.value)}
          placeholder="123 Main Street, Sector 5"
          required
        />
      </div>

      <div>
        <Label htmlFor="area">Area / Locality</Label>
        <Input
          id="area"
          value={area}
          onChange={(e) => onAreaChange?.(e.target.value)}
          placeholder="Suraj Nagar, MG Road, etc."
        />
        <p className="text-xs text-muted-foreground mt-1">
          Add your locality or neighborhood for better discoverability
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="city">City *</Label>
          <Input
            id="city"
            value={city}
            onChange={(e) => onCityChange(e.target.value)}
            placeholder="Mumbai"
            required
          />
        </div>
        <div>
          <Label htmlFor="state">State *</Label>
          <Input
            id="state"
            value={state}
            onChange={(e) => onStateChange(e.target.value)}
            placeholder="Maharashtra"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <Label htmlFor="zipCode">ZIP / Pincode</Label>
          <Input
            id="zipCode"
            value={zipCode}
            onChange={(e) => onZipCodeChange(e.target.value)}
            placeholder="400001"
          />
        </div>
        <div>
          <Label htmlFor="locCountry">Country</Label>
          <Input
            id="locCountry"
            value={country}
            onChange={(e) => onCountryChange?.(e.target.value)}
            placeholder="India"
          />
        </div>
      </div>

      <div className="flex items-end">
        <Button
          type="button"
          variant="secondary"
          onClick={geocodeAddress}
          disabled={isDetecting || !address || !city || !state}
          className="w-full gap-2"
        >
          {isDetecting ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Getting Coordinates...
            </>
          ) : (
            <>
              <MapPin className="w-4 h-4" />
              Get Coordinates from Address
            </>
          )}
        </Button>
      </div>

      {/* Status feedback */}
      {locationStatus === "success" && statusMessage && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-md">
          <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4" />
            {statusMessage}
          </p>
        </div>
      )}
      {locationStatus === "error" && statusMessage && (
        <div className="p-3 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-md">
          <p className="text-sm text-red-700 dark:text-red-400">
            {statusMessage}
          </p>
        </div>
      )}

      {hasValidCoordinates && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800 rounded-md">
          <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium flex items-center gap-2">
            <MapPin className="w-4 h-4" />
            Location Saved:
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-500 mt-1 font-mono">
            Lat: {displayLat}, Lng: {displayLng}
          </p>
        </div>
      )}

      {/* Interactive Map — click to select location */}
      <div className="relative">
        <LocationPickerMap
          latitude={hasValidCoordinates ? parsedLat : null}
          longitude={hasValidCoordinates ? parsedLng : null}
          onLocationSelect={handleMapLocationSelect}
          height="250px"
        />
        {isReverseGeocoding && (
          <div className="absolute top-2 left-2 bg-white/90 dark:bg-gray-800/90 rounded px-2 py-1 flex items-center gap-1 text-xs shadow">
            <Loader2 className="w-3 h-3 animate-spin" />
            Fetching address...
          </div>
        )}
      </div>

      <p className="text-xs text-muted-foreground">
        💡 Tip: Use GPS, enter your address and click &ldquo;Get
        Coordinates&rdquo;, or click directly on the map to pin your exact
        business location.
      </p>
    </div>
  );
}
