import { SidebarProvider, SidebarInset } from "@/components/ui/sidebar.tsx";
import { AppSidebar } from "@/components/app_sidebar.tsx";
import React, { useState } from "react";
import { ClustersView } from "@/components/clusters_view.tsx";

function App() {
  const defaultOpen = !document.cookie.includes("sidebar_state=false");
  const [ActiveComponent, setActiveComponent] = useState<
    React.ComponentType<any>
  >(() => ClustersView);

  const handleComponentChange = (Component: React.ComponentType) => {
    setActiveComponent(() => Component);
  };

  return (
    <div>
      <SidebarProvider defaultOpen={defaultOpen}>
        <AppSidebar
          activeComponent={ActiveComponent}
          onComponentChange={handleComponentChange}
        />
        <SidebarInset>

          <ActiveComponent />
        </SidebarInset>
      </SidebarProvider>
    </div>
  );
}

export default App;