import { combineReducers, configureStore } from "@reduxjs/toolkit";
import authReducer, {
  loginUser,
  logoutUser,
} from "@/modules/auth/store/auth.slice";
import conversationsReducer from "@/modules/conversations/store/conversations.slice";
import customersReducer from "@/modules/customers/store/customers.slice";
import approvalsReducer from "@/modules/integrations/store/approvals.slice";
import integrationsReducer from "@/modules/integrations/store/integrations.slice";
import knowledgeBaseReducer from "@/modules/knowledge-base/store/knowledge-base.slice";
import personasReducer from "@/modules/agents/store/personas.slice";
import auditReducer from "@/modules/audit/store/audit.slice";
import billingReducer from "@/modules/billing/store/billing.slice";
import developerReducer from "@/modules/developer/store/developer.slice";
import tasksReducer from "@/modules/tasks/store/tasks.slice";
import monitoringReducer from "@/modules/workflows/store/monitoring.slice";
import workflowsReducer from "@/modules/workflows/store/workflows.slice";
import workspacesReducer from "@/modules/workspaces/store/workspaces.slice";

const appReducer = combineReducers({
  auth: authReducer,
  conversations: conversationsReducer,
  customers: customersReducer,
  integrations: integrationsReducer,
  approvals: approvalsReducer,
  knowledgeBase: knowledgeBaseReducer,
  personas: personasReducer,
  developer: developerReducer,
  billing: billingReducer,
  audit: auditReducer,
  tasks: tasksReducer,
  workflows: workflowsReducer,
  monitoring: monitoringReducer,
  workspaces: workspacesReducer,
});

const rootReducer: typeof appReducer = (state, action) => {
  if (
    logoutUser.fulfilled.match(action) ||
    loginUser.fulfilled.match(action)
  ) {
    return appReducer(undefined, action);
  }
  return appReducer(state, action);
};

export function makeStore() {
  return configureStore({
    reducer: rootReducer,
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
