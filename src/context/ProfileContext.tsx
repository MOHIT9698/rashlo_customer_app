import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import { AddressFormValues } from '@/sections/profile_section/AddressFormModal';
import { AddressResponse, LastOrder, ProfileApiResponse } from '@/types/profile';
import { useRouter } from 'expo-router';
import { createContext, ReactNode, useContext, useEffect, useState } from 'react';
import { useAuth } from './AuthContext';
import { useShop } from './ShopContext';
import { useToast } from './ToastContext';

export type AddressLabel = 'Home' | 'Work' | 'Other';

export interface Address {
  id: string;
  label: AddressLabel;
  text: string;
  isDefault: boolean;
  latitude: number,
  longitude: number,
}



export interface NotificationPrefs {
  orderUpdates: boolean;
  offers: boolean;
}

export const MAX_ADDRESSES = 3;
export const MAX_FAMILY_SIZE = 15;

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  const first = parts[0].charAt(0);
  const second = parts.length > 1 ? parts[parts.length - 1].charAt(0) : '';
  return (first + second).toUpperCase();
}

interface ProfileContextType {
  name: string;
  lastName: string;
  fullName: string
  phone: string;
  isLoggedIn: boolean;
  addresses: Address[];
  notifications: NotificationPrefs;
  familySize: number;
  orderCount: number;
  lastOrder: LastOrder | null;
  updateName: (name: { f_name: string, l_name: string }) => void;
  addAddress: (values: { label: AddressLabel; text: string }) => Promise<boolean>;
  updateAddress: (id: string, values: AddressFormValues) => void;
  deleteAddress: (id: string) => void;
  setDefaultAddress: (id: string, values: { label: AddressLabel; text: string }) => void;
  setNotification: (key: keyof NotificationPrefs, value: boolean) => void;
  setFamilySize: (size: number) => void;
  loginProfile: () => void;
  logoutProfile: () => void;
  deleteAccount: () => void;
}

const ProfileContext = createContext<ProfileContextType | undefined>(undefined);

// Demo data. Replace with the real user once loginProfile and your backend are wired up.
// const DEMO_ADDRESSES: Address[] = [
//   { id: 'addr-1', label: 'Home', text: 'House 12, Nissing Road, Karnal, Haryana', isDefault: true },
// ];

export function ProfileProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { showToast } = useToast();
  const { logout, isAuthenticated,userType } = useAuth();
  const { fetchShops,settingTrusterShop } = useShop();
  const [name, setName] = useState("User");
  const [lastName, setLastName] = useState("");
  const [fullName, setFullName] = useState("");
  const [orderCount, setOrderCount] = useState(0);
  const [lastOrder, setLastOrder] = useState<LastOrder | null>(null);
  const [phone, setPhone] = useState('+91 98765 43210');
  const [isLoggedIn, setIsLoggedIn] = useState(true);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [notifications, setNotifications] = useState<NotificationPrefs>({
    orderUpdates: true,
    offers: false,
  });

  const [familySize, setFamilySizeState] = useState(4);

  // Always keep family size within a sensible range, whatever the UI sends
  function setFamilySize(size: number) {
    setFamilySizeState(Math.min(MAX_FAMILY_SIZE, Math.max(1, Math.round(size))));
  }

  function updateName(names: { f_name: string, l_name: string }) {
    setName(names.f_name.trim());
    setLastName(names.l_name.trim());
    setFullName(names.f_name.trim() + " " + names.l_name.trim());

  }





  const fetchAddresses = async () => {
    try {
      const result = await apiRequest<AddressResponse>({
        method: "GET",
        endpoint: endPoints.address.get,
      })
      if (!result?.status || !result?.data) {
        return;
      }
      setAddresses(
        (result.data ?? []).map((address) => ({
          id: String(address.id),
          label:
            address.address_type.toLowerCase() === 'home'
              ? 'Home'
              : address.address_type.toLowerCase() === 'work'
                ? 'Work'
                : 'Other',
          text: address.full_address,
          isDefault: address.is_default,
          longitude: address.longitude,
          latitude: address.latitude
        }))
      );

    } catch (err: any) {
      showToast(err?.message ?? "Failed to fetch address:", "error");
    }
  }

  async function addAddress(values: AddressFormValues): Promise<boolean> {
    if (addresses.length >= MAX_ADDRESSES) return false;
    try {

      const result = await apiRequest<ProfileApiResponse>({
        method: "POST",
        endpoint: endPoints.address.post,
        data: {
          "address_type": values?.label.toLowerCase(),
          "full_address": values.text,
          latitude: values.latitude,
          longitude: values.longitude,
          "is_default": addresses.length === 0
        }
      })
      if (result?.status || result?.data) {
        showToast(result?.msg ?? "Address added successfully!", "success");
        fetchAddresses();
        return true;
      } else {
        return false;
      }
    } catch (error: any) {
      showToast(error?.message ?? "Failed to add Address!", "error");
      return false;
    }

  }

  async function updateAddress(id: string, values: AddressFormValues,setDefault?:boolean) {

    try {

      const result = await apiRequest<ProfileApiResponse>({
        method: "PATCH",
        endpoint: endPoints.address.patch(id),
        data: {
          "address_type": values?.label.toLowerCase(),
          "full_address": values.text,
          latitude: values.latitude,
          longitude: values.longitude,
          "is_default": values?.is_default ?? true,
        }
      })
      if (result?.status || result?.data) {
        showToast(result?.msg ?? "Address updated successfully!", "success");
        fetchAddresses();
        if(setDefault && values?.latitude && values?.longitude){
          fetchShops(values?.latitude,values?.longitude)
        }

        return true;
      } else {
        return false;
      }
    } catch (error: any) {
      showToast(error?.message ?? "Failed to update Address!", "error");
      return false;
    }

  }

  async function deleteAddress(id: string) {
    try {

      const result = await apiRequest<ProfileApiResponse>({
        method: "DELETE",
        endpoint: endPoints.address.delete(id),
      })
      if (result?.status || result?.data) {
        showToast(result?.msg ?? "Address deleted successfully!", "success");
        fetchAddresses();
        return true;
      } else {
        return false;
      }
    } catch (error: any) {
      showToast(error?.message ?? "Failed to delete Address!", "error");
      return false;
    }
  }

  function setDefaultAddress(id: string, values: { label: AddressLabel; text: string }) {
    const data = {
      ...values,
      is_default: true,
    }
    
    updateAddress(id, data,true);
  }

  function setNotification(key: keyof NotificationPrefs, value: boolean) {
    setNotifications((prev) => ({ ...prev, [key]: value }));
  }

  function loginProfile() {
    setIsLoggedIn(true);
  }

  async function logoutProfile() {
    await logout();
    router.replace("/welcome");
    setIsLoggedIn(false);
  }

  function deleteAccount() {
    setName('');
    setLastName('');
    setFullName('');
    setPhone('');
    setAddresses([]);
    settingTrusterShop(null);
    setNotifications({ orderUpdates: true, offers: false });
    setIsLoggedIn(false);
  }

  const clearProfile = () => {
    setName('');
    setLastName('');
    setFullName(''),
      setPhone('');
    setIsLoggedIn(false);
    setAddresses([]);
    setFamilySizeState(1);
    settingTrusterShop(null);
    setNotifications({
      orderUpdates: true,
      offers: false,
    });
  };

  const fetchProfile = async () => {
    try {

      const result = await apiRequest<ProfileApiResponse>({
        method: "GET",
        endpoint: endPoints.profile.get,
      })
      // Add your API client call here.
      // It should return the ProfileApiResponse.

      if (!result?.status || !result?.data) {
        clearProfile();
        return;
      }

      const profile = result.data;
      const shop = profile?.trusted_shop ?? {};

      setName(
        profile.first_name ?? ''.trim()
      );
      setLastName(profile.last_name ?? ''.trim())
      setFullName(
        `${profile.first_name ?? ''} ${profile.last_name ?? ''}`.trim()
      );

      setPhone(profile.mobile_number ?? '');
      setOrderCount(profile.my_orders_count ?? 0);
      setLastOrder(profile.last_order ?? null);

      setIsLoggedIn(true);

      setAddresses(
        (profile.addresses ?? []).map((address) => ({
          id: String(address.id),
          label:
            address.address_type.toLowerCase() === 'home'
              ? 'Home'
              : address.address_type.toLowerCase() === 'work'
                ? 'Work'
                : 'Other',
          text: address.full_address,
          isDefault: address.is_default,
          longitude: address.longitude,
          latitude: address.latitude
        }))
      );
      settingTrusterShop(profile?.trusted_shop ?? {});
      const currentAddress = profile.addresses.find((ele) => ele?.is_default) ?? null;
      if (currentAddress) {
        fetchShops(currentAddress?.latitude, currentAddress?.longitude);
      }
    } catch (error: any) {
      showToast(error?.message ?? "Failed to fetch profile:", "error");
    }
  };

  useEffect(() => {
    if (isAuthenticated && userType === "customer") {
      fetchProfile();
    } else {
      clearProfile();
    }
  }, [isAuthenticated]);

  return (
    <ProfileContext.Provider
      value={{
        name,
        lastName,
        fullName,
        phone,
        isLoggedIn,
        addresses,
        notifications,
        familySize,
        orderCount,
        lastOrder,
        setFamilySize,
        updateName,
        addAddress,
        updateAddress,
        deleteAddress,
        setDefaultAddress,
        setNotification,
        loginProfile,
        logoutProfile,
        deleteAccount,
      }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export function useProfile() {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error('useProfile must be used inside a ProfileProvider');
  return ctx;
}