export function tabsForUser(tabs, currentUser) {
  if (!currentUser || !["CHU_TRO", "KHACH_THUE"].includes(currentUser.vai_tro)) return [];
  if (currentUser.vai_tro === "KHACH_THUE" && currentUser.settledReadOnly) {
    return tabs.filter((tab) => ["/tenant/rental-info", "/notifications/inbox", "/tenant/payment-simulator"].includes(tab.route));
  }
  return tabs.filter((tab) => !tab.roles || tab.roles.includes(currentUser.vai_tro));
}

export function tabForRoute(tabs, route, currentUser) {
  return tabsForUser(tabs, currentUser).find((tab) => tab.route === route);
}
