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
