import { createContext, ReactNode, useContext, useState } from 'react';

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
  trustedShopId: string | null;
  trustedShop: TrustedShop | null;
  setTrustedShopId: (id: string | null) => void;
  setTrustedShop: (TrustedShop: TrustedShop | null) => void;
}

const ShopContext = createContext<ShopContextType | undefined>(undefined);

export function ShopProvider({ children }: { children: ReactNode }) {
  const [trustedShopId, setTrustedShopId] = useState<string | null>(null);
  const [trustedShop, setTrustedShop] = useState<TrustedShop | null>(null);

  return (
    <ShopContext.Provider value={{ trustedShopId, setTrustedShopId, setTrustedShop,trustedShop }}>
      {children}
    </ShopContext.Provider>
  );
}

export function useShop() {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used inside a ShopProvider');
  return ctx;
}