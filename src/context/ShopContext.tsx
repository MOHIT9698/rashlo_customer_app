import { apiRequest } from '@/api/apiClient';
import { endPoints } from '@/api/endPoints';
import { createContext, ReactNode, useContext, useState } from 'react';
import { useToast } from './ToastContext';


export interface Shop {
  id: number;
  name: string;
  phone_number: string;
  full_address: string;
  latitude: number;
  longitude: number;
  verified: boolean;
  delivery_radius_km: number;
  open_now: boolean;
  categories_served: string[];
  is_active: boolean;
  distance_km: number;
  delivers_here: boolean;
}

export interface ShopsData {
  items: Shop[];
  total: number;
}

export interface ShopsApiResponse {
  status: boolean;
  msg: string;
  data: ShopsData;
}
export interface TrustedShopsApiResponse {
  status: boolean;
  msg: string;
  data: Shop;
}


export interface TrustedShop {
  id: number;
  name: string;
  phone_number?: string;
  full_address: string;
  latitude: number;
  longitude: number;
  verified: boolean;         // manually verified by the platform — this is what backs "trusted"
  delivery_radius_km: number;  // shop won't reliably deliver beyond this
  open_now: boolean;
  categories_served: string[]; // category ids this shop stocks, e.g. 'atta', 'oil'
  is_active: boolean;
}


interface ShopContextType {
  trustedShop: TrustedShop | null;
  shopsList: Shop[] | null;
  setTrustedShop: (TrustedShop: TrustedShop | null) => void;
  fetchShops: (lat: number, long: number) => Promise<void>;
  setTrustedShopApi: (id: number) => Promise<void>;
  delTrustedShopApi: () => Promise<void>;
  settingTrusterShop: (TrustedShop: TrustedShop | null) => void;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [trustedShop, setTrustedShop] = useState<TrustedShop | null>(null);
  const [shopsList, setShopsList] = useState<Shop[]>([]);
  const { showToast } = useToast();



  const fetchShops = async (lat: number, long: number) => {
    try {
      const result = await apiRequest<ShopsApiResponse>({
        method: "GET",
        endpoint: endPoints.shops.list(lat, long)
      })
      if (result.status) {
        console.log("shops result", result);
        if (result.data.items?.length) {
          setShopsList(result.data.items)
        }
      }

    } catch (err: any) {
      showToast(err?.message ?? "Failed to fetch shops:", "error");
    }
  }


  const setTrustedShopApi = async (id: number) => {
    try {
      const result = await apiRequest<TrustedShopsApiResponse>({
        method: "PUT",
        endpoint: endPoints.trustedShop.set,
        data: { shop_id: id }
      })
      if (result.status) {
        settingTrusterShop(result?.data)
        showToast(result?.msg ?? "Trusted shop saved successfully.", "success");
      }

    } catch (err: any) {
      showToast(err?.message ?? "Failed to save Trusted shop :", "error");
    }
  }

  const delTrustedShopApi = async () => {
    try {
      const result = await apiRequest<TrustedShopsApiResponse>({
        method: "DELETE",
        endpoint: endPoints.trustedShop.del,
      })
      if (result.status) {
        settingTrusterShop(null)
        showToast(result?.msg ?? "Trusted shop Removed.", "success");
      }

    } catch (err: any) {
      showToast(err?.message ?? "Failed!", "error");
    }
  }

  const settingTrusterShop = (shop: TrustedShop | null) => {
    setTrustedShop(shop)
  }





  return (
    <ShopContext.Provider value={{setTrustedShop, trustedShop, fetchShops, shopsList, settingTrusterShop , setTrustedShopApi,delTrustedShopApi}}>
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used inside a ShopProvider');
  return ctx;
}