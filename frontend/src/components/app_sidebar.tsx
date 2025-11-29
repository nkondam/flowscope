import {
  Layers3Icon,
  MessagesSquareIcon,
  SendIcon,
  Settings,
  Users,
  ChevronDown,
  Boxes,
} from 'lucide-react';
import AppIcon from '@/assets/icon.png';
import { useState, useEffect } from 'react';
import { GetConnections, GetActiveConnection } from '../../wailsjs/go/service/KafkaService';
import { service } from '../../wailsjs/go/models';
import { EventsOn } from '../../wailsjs/runtime';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  SidebarFooter,
} from '@/components/ui/sidebar.tsx';
import { ClustersView } from '@/components/clusters_view';
import { TopicsView } from '@/components/topics_view';
import { ConsumerView } from '@/components/consumer_view';
import { ProducerView } from '@/components/producer_view';
import { ConsumerGroupsView } from '@/components/consumer_groups_view';
import { SettingsView } from '@/components/settings_view';

import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';



type AppSidebarProps = {
  onComponentChange: (component: React.ComponentType<any>) => void;
  activeComponent: React.ComponentType<any>;
};



export function AppSidebar({
  onComponentChange,
  activeComponent,
}: AppSidebarProps) {

  const [connections, setConnections] = useState<service.Connection[]>([]);
  const [activeConnection, setActiveConnection] = useState<service.Connection | null>(null);

  useEffect(() => {
    GetConnections().then(setConnections).catch(console.error);
    GetActiveConnection().then((conn) => {
      if (conn && conn.name !== "") {
        setActiveConnection(conn);
      }
    }).catch(console.error);

    EventsOn("connection_changed", (conn: service.Connection) => {
      setActiveConnection(conn);
    });
  }, []);

  const data = {
    navMain: [
      {
        title: "Clusters",
        component: ClustersView,
        icon: Boxes,
      },
      {
        title: "Topics",
        component: TopicsView,
        icon: Layers3Icon,
      },
      {
        title: "Consumer",
        component: ConsumerView,
        icon: MessagesSquareIcon,
      },
      {
        title: "Producer",
        component: ProducerView,
        icon: SendIcon,
      },
      {
        title: "Consumer Groups",
        component: ConsumerGroupsView,
        icon: Users,
      },
      {
        title: "Settings",
        component: SettingsView,
        icon: Settings,
      },
    ],
  };

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <div className="flex items-center gap-2 px-2 py-4">
              <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
                <img src={AppIcon} className="size-6" alt="Flowscope Logo" />
              </div>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">Flowscope</span>
                <span className="truncate text-xs">Kafka Manager</span>
              </div>
            </div>
          </SidebarMenuItem>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
                >
                  <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-blue-500 text-white">
                    <Boxes className="size-4" />
                  </div>
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">
                      {activeConnection ? activeConnection.name : "Select Cluster"}
                    </span>
                    <span className="truncate text-xs">
                      {activeConnection ? activeConnection.bootstrapServer : "No Active Connection"}
                    </span>
                  </div>
                  <ChevronDown className="ml-auto" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-[--radix-dropdown-menu-trigger-width] min-w-56 rounded-lg" align="start" side="bottom" sideOffset={4}>
                {connections.map((conn) => (
                  <DropdownMenuItem key={conn.id} onSelect={() => { /* Handle selection if needed, currently handled by backend active state */ }}>
                    <div className="flex flex-col">
                      <span className="font-medium">{conn.name}</span>
                      <span className="text-xs text-muted-foreground">{conn.bootstrapServer}</span>
                    </div>
                  </DropdownMenuItem>
                ))}
                {connections.length === 0 && (
                  <DropdownMenuItem disabled>
                    <span>No clusters found</span>
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Platform</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {data.navMain.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton
                    tooltip={item.title}
                    isActive={activeComponent === item.component}
                    onClick={() => onComponentChange(item.component)}
                  >
                    {item.icon && <item.icon />}
                    <span>{item.title}</span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarTrigger />
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

    </Sidebar>
  );
}
