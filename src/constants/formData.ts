import z from "zod";
import { loginCustomerSchema, registerSchema } from "./schema";

export type RegisterFormData = z.infer<typeof registerSchema>;
export type LoginCustomerFormData = z.infer<typeof loginCustomerSchema>;
export type UserType = RegisterFormData["user_type"];