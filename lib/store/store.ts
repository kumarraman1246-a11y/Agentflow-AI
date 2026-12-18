import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/modules/auth/store/auth.slice";
import conversationsReducer from "@/modules/conversations/store/conversations.slice";
import customersReducer from "@/modules/customers/store/customers.slice";
import approvalsReducer from "@/modules/integrations/store/approvals.slice";
import integrationsReducer from "@/modules/integrations/store/integrations.slice";
import knowledgeBaseReducer from "@/modules/knowledge-base/store/knowledge-base.slice";
import monitoringReducer from "@/modules/workflows/store/monitoring.slice";
import workflowsReducer from "@/modules/workflows/store/workflows.slice";

export function makeStore() {
  return configureStore({
    reducer: {
      auth: authReducer,
      conversations: conversationsReducer,
      customers: customersReducer,
      integrations: integrationsReducer,
      approvals: approvalsReducer,
      knowledgeBase: knowledgeBaseReducer,
      workflows: workflowsReducer,
      monitoring: monitoringReducer,
    },
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
