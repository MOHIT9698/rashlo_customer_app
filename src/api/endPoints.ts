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
    }
}