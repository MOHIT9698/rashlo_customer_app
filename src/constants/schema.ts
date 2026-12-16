import z from "zod";

export const registerSchema = z
    .object({
        user_type: z.enum(["customer", "store"]),
        // Adjust the regex if you support other countries
        mobile_number: z
            .string()
            .trim()
            .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit mobile number"),
        first_name: z.string().trim().min(2, "Enter at least 2 characters"),
        last_name: z.string().trim().min(1, "Enter your last name"),
    })
   

export const loginCustomerSchema = z.object({
    mobile_number: z
        .string()
        .regex(/^[0-9]{10}$/, "Mobile number must be exactly 10 digits"),
});

