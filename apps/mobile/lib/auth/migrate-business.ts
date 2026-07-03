import AsyncStorage from "@react-native-async-storage/async-storage";
import { linkBusiness } from "@/lib/api/client";
import {
  getBusinessProfile,
  getLanguage,
  saveBusinessProfile,
  type StoredBusiness,
} from "@/lib/storage";

export async function syncLocalBusinessToServer(): Promise<StoredBusiness | null> {
  const profile = await getBusinessProfile();
  if (!profile) {
    throw new Error("Business details are missing. Go back and complete business setup.");
  }

  const language = await getLanguage();
  const businessType =
    (await AsyncStorage.getItem("aiboss_business_type")) ?? "other";

  const result = await linkBusiness({
    name: profile.name,
    phone: profile.phone,
    gst: profile.gst,
    businessType,
    language,
  });

  if (!result.business) {
    return profile;
  }

  const synced: StoredBusiness = {
    id: result.business.id,
    name: result.business.name,
    phone: result.business.phone ?? profile.phone,
    gst: result.business.gstNumber ?? profile.gst,
  };

  await saveBusinessProfile(synced);
  await AsyncStorage.setItem("aiboss_onboarded", "true");

  return synced;
}

export async function syncBusinessFromMe(
  businesses: Array<{
    id: string;
    name: string;
    phone: string | null;
    gstNumber: string | null;
  }>,
): Promise<StoredBusiness | null> {
  const primary = businesses[0];
  if (!primary) {
    return null;
  }

  const synced: StoredBusiness = {
    id: primary.id,
    name: primary.name,
    phone: primary.phone ?? "",
    gst: primary.gstNumber ?? undefined,
  };

  await saveBusinessProfile(synced);
  await AsyncStorage.setItem("aiboss_onboarded", "true");
  return synced;
}
