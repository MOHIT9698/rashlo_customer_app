import { TrustedShop } from "@/context/ShopContext";

export interface ProfileApiAddress {
  id: number;
  address_type: string;
  full_address: string;
  is_default: boolean;
  latitude: number,
  longitude: number,
}

export interface LastOrder {
  id: number,
  trusted_shop: {
    id: number,
    name: string
  },
  order_date: string
}

export interface ProfileApiData {
  id: number;
  first_name: string;
  last_name: string;
  mobile_number: string;
  addresses: ProfileApiAddress[];
  trusted_shop: TrustedShop,
  my_orders_count: number,
  last_order: LastOrder | null,
}

export interface ProfileApiResponse {
  status: boolean;
  msg: string;
  data: ProfileApiData;
}
export interface AddressResponse {
  status: boolean;
  msg: string;
  data: ProfileApiAddress[];
}
