import { inboxMeta, mountInbox } from "./inbox-view.mjs";
import { go, routeAllowed } from "../../core/router.js";
import "./inbox.css";

export default { ...inboxMeta, render: context => mountInbox(context, { navigate: go, routeAllowed }) };
