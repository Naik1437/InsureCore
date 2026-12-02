import {z} from 'zod';
export const id = z.string().uuid();
export const money = z.string().regex(/^\d{1,12}(\.\d{1,2})?$/).refine(value=>Number(value)>0);
export const date = z.string().date();
export const note = z.string().trim().min(4).max(1000);
export const label = z.string().trim().toLowerCase().regex(/^[a-z][a-z0-9-]{1,35}$/);
export const quoteInput=z.object({customer_id:id.optional(),product_id:id,sum_insured:money,risk:z.enum(['standard','elevated'])});
export const claimInput=z.object({policy_id:id,incident_ref:z.string().trim().toUpperCase().min(3).max(80),
  incident_on:date,peril:label,description:note,amount:money});
export const paging=z.object({page:z.coerce.number().int().min(1).max(10000).default(1),
  q:z.string().trim().max(100).default(''), status:z.string().max(32).default('')});
