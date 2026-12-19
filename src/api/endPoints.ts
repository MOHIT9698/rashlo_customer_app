export const endPoints = {
    auth: {
        register: `/auth/register`,
        login: `/auth/login`,
        resendOtp: `/auth/resend-otp`,
        verifyOtp: `/auth/verify-otp`,
        refreshToken: `/auth/refresh-token`,
    },
    profile: {
        get: "/customer/profile",
        update: "/customer/profile",
    },
    address: {
        get: "/customer/addresses",
        post: "/customer/addresses",
        patch: (address_id: string) => `/customer/addresses/${address_id}`,
        delete: (address_id: string) => `/customer/addresses/${address_id}`
    },
    order: {
        post: "/customer/orders",
        list: "/customer/orders",
        detail: (order_id: number | string) => `/customer/orders/${order_id}`,
        cancel: (order_id: number | string) => `/customer/orders/${order_id}/cancel`,
    },
    shops: {
        list: (lat: number | undefined, long: number | undefined) => `/shops/search?latitude=${lat}&longitude=${long}&radius_km=5&limit=20&offset=0`,
    },
    trustedShop: {
        set: "/customer/trusted-shop",
        del: "/customer/trusted-shop"
    },
    storeShop: {
        mine: "/shops/mine",
        verificationRequest: "/shops/mine/verification-request",
        availability: "/shops/mine/availability",
    },
    storeOrder:
    {
        list: "/shops/mine/orders",
        cancel: (id) => "",
        status: (order_id: number | string) => `/shops/mine/orders/${order_id}/status`,
        accept: (order_id: number | string) => `/shops/mine/orders/${order_id}/accept`,
        detail: (order_id: number | string) => `/shops/mine/orders/${order_id}`,
    }
}