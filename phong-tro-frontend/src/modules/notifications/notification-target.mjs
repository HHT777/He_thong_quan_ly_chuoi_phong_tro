export function ownerIncidentTarget(row) {
  const target = row?.target;
  return target?.verified === true && target.resourceType === "incident"
    && /^\/operations\/incidents\?incidentId=[0-9a-f-]{36}$/i.test(target.route || "") ? target.route : null;
}

export function ownerAccountLockTarget(row) {
  const target = row?.target;
  return row?.loai_thong_bao === "CAN_KHOA_TAI_KHOAN" && target?.verified === true
    && target.resourceType === "tenantAccount"
    && /^\/residents-contracts\/accounts\?tenantId=[0-9a-f-]{36}&contractId=[0-9a-f-]{36}&reportId=[0-9a-f-]{36}$/i.test(target.route || "")
    ? target.route : null;
}

const routeParameters = {
  "/operations/incidents": ["incidentId"], "/tenant/incidents": ["incidentId"],
  "/residents-contracts/contracts": ["contract"], "/tenant/rental-info": ["contract", "billId"],
  "/operations/move-outs": ["requestId", "proposalId"], "/residents-contracts/requests": ["requestId"],
  "/tenant/requests": ["requestId", "tab", "proposalId"], "/residents-contracts/accounts": ["tenantId", "contractId", "reportId"],
  "/operations/meter-readings": ["buildingId", "roomId", "period"], "/residents-contracts/reservations": ["reservationId"],
  "/finance/bills": ["billId"], "/finance/debts": ["billId"], "/finance/reconciliation": ["paymentId"],
  "/tenant/finance": ["billId", "paymentId"],
};

export function inboxTarget(row, user, allowed) {
  const route = row.target?.verified === true ? row.target.route : !row.target ? row.targetFallback : null;
  if (typeof route !== "string" || !/^\/[a-z]/.test(route) || /[\\#]/.test(route)) return null;
  const [path, search = ""] = route.split("?");
  const tenant = user?.vai_tro === "KHACH_THUE";
  const params = new URLSearchParams(search);
  const keys = routeParameters[path];
  if (!keys || tenant !== path.startsWith("/tenant/") || !allowed(path, user)) return null;
  if (row.target?.resourceType === "incident" && !path.endsWith("/incidents")) return null;
  if (row.target && !params.has(keys[0])) return null;
  for (const [key, value] of params) {
    if (!keys.includes(key) || params.getAll(key).length !== 1) return null;
    if (key === "tab" ? !["move-out", "renewal", "co-tenants"].includes(value)
      : key === "period" ? !/^\d{4}-(0[1-9]|1[0-2])$/.test(value)
      : !/^[0-9a-f-]{36}$/i.test(value)) return null;
  }
  if (path === "/tenant/requests" && params.get("tab") === "co-tenants") {
    return allowed("/tenant/co-tenants", user)
      ? `/tenant/co-tenants?${new URLSearchParams({ requestId: params.get("requestId") })}`
      : null;
  }
  return route;
}

export async function openInboxItem(api, row, user, allowed) {
  const response = await api.patch(`/v1/notifications/${encodeURIComponent(row.ma_thong_bao)}/read`, {});
  const fresh = response.data?.ma_thong_bao ? response.data : row;
  return { route: inboxTarget(fresh, user, allowed), reason: fresh.targetReason };
}
