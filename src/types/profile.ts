export interface ProfileApiAddress {
  id: number;
  address_type: string;
  full_address: string;
  is_default: boolean;
  latitude: number,
  longitude: number,
}

export interface ProfileApiData {
  id: number;
  first_name: string;
  last_name: string;
  mobile_number: string;
  addresses: ProfileApiAddress[];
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
