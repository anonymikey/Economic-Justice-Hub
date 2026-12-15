import { supabase } from "./supabase";

export interface DBEvent {
  id: string;
  title: string;
  description: string;
  date: string;
  date_iso: string;
  location: string;
  time: string;
  category: string;
  emoji: string;
  featured: boolean;
  published: boolean;
  created_at: string;
}

export interface DBProgram {
  id: string;
  title: string;
  description: string;
  category: string;
  icon: string;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface DBPublication {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  tags: string;
  pdf_url: string;
  cover_image: string;
  published_at: string | null;
  featured: boolean;
  published: boolean;
  created_at: string;
  updated_at: string;
}

export interface DBContact {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  created_at: string;
}

export interface DBDonation {
  id: string;
  donor_name: string;
  donor_email: string;
  donor_phone?: string;
  amount_kes: number;
  payment_method: string;
  provider?: string;
  reference: string;
  message: string;
  status?: string;
  provider_message?: string | null;
  updated_at?: string | null;
  mpesa_receipt?: string | null;
  checkout_request_id?: string | null;
  paystack_reference?: string | null;
  provider_transaction_id?: string | null;
  created_at: string;
}

export interface DBNewsletter {
  id: string;
  email: string;
  name: string;
  created_at: string;
  updated_at: string;
  active: boolean;
}

export interface DBUser {
  id: string;
  email: string;
  full_name: string;
  phone: string;
  organization: string;
  is_admin: boolean;
  created_at: string;
}

export const adminQueries = {
  events: {
    list: () => supabase.from("events").select("*").order("date_iso", { ascending: false }),
    listPublished: () => supabase.from("events").select("*").eq("published", true).order("date_iso", { ascending: true }),
    insert: (data: Omit<DBEvent, "id" | "created_at">) => supabase.from("events").insert(data).select().single(),
    update: (id: string, data: Partial<DBEvent>) => supabase.from("events").update(data).eq("id", id).select().single(),
    delete: (id: string) => supabase.from("events").delete().eq("id", id),
  },
  programs: {
    list: () => supabase.from("programs").select("*").order("created_at", { ascending: false }),
    listActive: () => supabase.from("programs").select("*").eq("published", true).order("created_at", { ascending: false }),
    insert: (data: Omit<DBProgram, "id" | "created_at" | "updated_at">) => supabase.from("programs").insert(data).select().single(),
    update: (id: string, data: Partial<DBProgram>) => supabase.from("programs").update(data).eq("id", id).select().single(),
    delete: (id: string) => supabase.from("programs").delete().eq("id", id),
  },
  publications: {
    list: () => supabase.from("publications").select("*").order("created_at", { ascending: false }),
    listPublished: () => supabase.from("publications").select("*").eq("published", true).order("created_at", { ascending: false }),
    insert: (data: Omit<DBPublication, "id" | "created_at" | "updated_at">) => supabase.from("publications").insert(data).select().single(),
    update: (id: string, data: Partial<DBPublication>) => supabase.from("publications").update(data).eq("id", id).select().single(),
    delete: (id: string) => supabase.from("publications").delete().eq("id", id),
  },
  contacts: {
    list: () => supabase.from("contact_submissions").select("*").order("created_at", { ascending: false }),
    delete: (id: string) => supabase.from("contact_submissions").delete().eq("id", id),
  },
  donations: {
    list: () => supabase.from("donations").select("*").order("created_at", { ascending: false }),
  },
  newsletter: {
    list: () => supabase.from("newsletter_subscriptions").select("*").order("created_at", { ascending: false }),
    listEmails: () => supabase.from("newsletter_subscriptions").select("email"),
    toggleActive: (id: string, active: boolean) => supabase.from("newsletter_subscriptions").update({ active }).eq("id", id),
    delete: (id: string) => supabase.from("newsletter_subscriptions").delete().eq("id", id),
    subscribe: (email: string, name: string) =>
      supabase.from("newsletter_subscriptions").upsert(
        { email: email.toLowerCase().trim(), name, active: true },
        { onConflict: "email", ignoreDuplicates: false }
      ).select().single(),
  },
  users: {
    list: () => supabase.from("users").select("id, email, full_name, phone, organization, is_admin, created_at").order("created_at", { ascending: false }),
    toggleAdmin: (id: string, is_admin: boolean) => supabase.from("users").update({ is_admin }).eq("id", id),
    getByEmail: (email: string) => supabase.from("users").select("is_admin").eq("email", email).single(),
  },
  preApprovedAdmins: {
    list: () => supabase.from("pre_approved_admins").select("*").order("created_at", { ascending: false }),
    add: (email: string) => supabase.from("pre_approved_admins").insert({ email: email.toLowerCase().trim() }).select().single(),
    remove: (email: string) => supabase.from("pre_approved_admins").delete().eq("email", email),
  },
};
