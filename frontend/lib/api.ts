// Client API REST - toutes les requêtes portent le cookie de session automatiquement.
const BASE = process.env.NEXT_PUBLIC_API_URL ?? "";

export interface ApiError { message: string; status: number }

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    credentials: "include", // cookie HttpOnly de session
    headers: { "Content-Type": "application/json", ...(options.headers as Record<string, string>) },
    ...options,
  });
  if (res.status === 401) {
    // Session expirée : on redirige vers la connexion.
    if (typeof window !== "undefined") window.location.href = "/login";
    throw new Error("Session expirée");
  }
  const text = await res.text();
  const data = text ? JSON.parse(text) : {};
  if (!res.ok) throw { message: (data?.message ?? data?.error ?? "Erreur").toString(), status: res.status, data } as ApiError;
  return data as T;
}

export const api = {
  // Auth
  register: (body: any) => request("/api/auth/register", { method: "POST", body: JSON.stringify(body) }),
  login: (body: any) => request("/api/auth/login", { method: "POST", body: JSON.stringify(body) }),
  logout: () => request("/api/auth/logout", { method: "POST" }),

  // Profil
  me: () => request<any>("/api/users/me"),
  updateProfile: (body: any) => request<any>("/api/users/me", { method: "PATCH", body: JSON.stringify(body) }),
  deleteAccount: () => request<any>("/api/users/me", { method: "DELETE" }),

  // Comptes
  accounts: (includeArchived = false) => request<any[]>(`/api/accounts${includeArchived ? "?archived=1" : ""}`),
  createAccount: (body: any) => request<any>("/api/accounts", { method: "POST", body: JSON.stringify(body) }),
  updateAccount: (id: string, body: any) => request<any>(`/api/accounts/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  archiveAccount: (id: string) => request<any>(`/api/accounts/${id}`, { method: "DELETE" }), // archivage logique (conserve l'historique)
  restoreAccount: (id: string) => request<any>(`/api/accounts/${id}/restore`, { method: "POST" }),
  accountBalance: (id: string) => request<{ balance: number }>(`/api/accounts/${id}/balance`),
  transfer: (body: any) => request<any>("/api/accounts/transfers", { method: "POST", body: JSON.stringify(body) }),

  // Transactions
  transactions: (params: Record<string, string | number>) => {
    const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
    return request<any>(`/api/transactions?${qs}`);
  },
  createTransaction: (body: any) => request<any>("/api/transactions", { method: "POST", body: JSON.stringify(body) }),
  updateTransaction: (id: string, body: any) => request<any>(`/api/transactions/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteTransaction: (id: string) => request<any>(`/api/transactions/${id}`, { method: "DELETE" }),

  // Catégories
  categories: () => request<any[]>("/api/categories"),
  createCategory: (body: any) => request<any>("/api/categories", { method: "POST", body: JSON.stringify(body) }),

  // Budgets
  budgetsOverview: () => request<any[]>("/api/budgets/overview"),
  budgets: () => request<any[]>("/api/budgets"), // tous les budgets, y compris période écoulée
  createBudget: (body: any) => request<any>("/api/budgets", { method: "POST", body: JSON.stringify(body) }),
  updateBudget: (id: string, body: any) => request<any>(`/api/budgets/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  deleteBudget: (id: string) => request<any>(`/api/budgets/${id}`, { method: "DELETE" }),

  // Import
  uploadImport: async (file: File, accountId: string) => {
    const form = new FormData();
    form.append("file", file);
    form.append("accountId", accountId);
    const res = await fetch(`${BASE}/api/imports/upload`, { method: "POST", credentials: "include", body: form });
    if (!res.ok) throw { message: (await res.json()).message ?? "Echec de l'upload", status: res.status };
    return res.json();
  },
  confirmImport: (batchId: string, selectedIndexes: number[]) =>
    request<any>(`/api/imports/${batchId}/confirm`, { method: "POST", body: JSON.stringify({ selectedIndexes }) }),
  duplicates: (batchId: string) => request<any[]>(`/api/imports/${batchId}/duplicates`),
  importHistory: () => request<any[]>("/api/imports"),
  cancelImport: (batchId: string) => request<any>(`/api/imports/${batchId}/cancel`, { method: "POST" }),

  // Épargne
  savingsGoals: () => request<any[]>("/api/savings-goals"),
  createSavingsGoal: (body: any) => request<any>("/api/savings-goals", { method: "POST", body: JSON.stringify(body) }),
  updateSavingsGoal: (id: string, body: any) => request<any>(`/api/savings-goals/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  archiveSavingsGoal: (id: string) => request<any>(`/api/savings-goals/${id}`, { method: "DELETE" }), // archivage (conserve les contributions)
  addContribution: (goalId: string, body: any) => request<any>(`/api/savings-goals/${goalId}/contributions`, { method: "POST", body: JSON.stringify(body) }),
  deleteContribution: (goalId: string, contributionId: string) => request<any>(`/api/savings-goals/${goalId}/contributions/${contributionId}`, { method: "DELETE" }),

  // Enveloppes Kakeibo (§A) — état calculé côté serveur (dotation, report, disponible)
  envelopes: (archived = false) => request<any[]>(`/api/envelopes${archived ? "?archived=1" : ""}`),
  createEnvelope: (body: any) => request<any>("/api/envelopes", { method: "POST", body: JSON.stringify(body) }),
  updateEnvelope: (id: string, body: any) => request<any>(`/api/envelopes/${id}`, { method: "PATCH", body: JSON.stringify(body) }),
  archiveEnvelope: (id: string) => request<any>(`/api/envelopes/${id}`, { method: "DELETE" }),
  restoreEnvelope: (id: string) => request<any>(`/api/envelopes/${id}/restore`, { method: "POST" }),
  envelopeMovements: (id: string) => request<any>(`/api/envelopes/${id}`),
  transferEnvelope: (body: any) => request<any>("/api/envelopes/transfers", { method: "POST", body: JSON.stringify(body) }),

  // Statistiques / rapports
  statsOverview: (params: Record<string, string>) => request<any>(`/api/statistics/overview?${new URLSearchParams(params)}`),
  statsEvolution: () => request<any[]>("/api/statistics/evolution"),
  monthlyReport: (year: number, month: number) => request<any>(`/api/reports/monthly?year=${year}&month=${month}`),

  // Notifications
  notifications: (unreadOnly = true) => request<any[]>(`/api/notifications${unreadOnly ? "?unreadOnly=true" : ""}`),
};
