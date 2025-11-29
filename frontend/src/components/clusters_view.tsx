// frontend/src/components/ClustersView.tsx
import { useState, useEffect, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PlusCircle, Trash2 } from 'lucide-react';
import { Connect, Disconnect, GetConnections, SaveConnection, DeleteConnection, GetActiveConnection } from '../../wailsjs/go/service/KafkaService';
import { EventsOn } from '../../wailsjs/runtime';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog.tsx";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { service } from "../../wailsjs/go/models";
type Connection = service.Connection;


export function ClustersView() {
    const [connections, setConnections] = useState<Connection[]>([]);
    const [activeConnection, setActiveConnection] = useState<Connection | null>(null);
    const [isDialogOpen, setDialogOpen] = useState(false);
    const [useSSL, setUseSSL] = useState(false);
    const [deleteConfirmationOpen, setDeleteConfirmationOpen] = useState(false);
    const [connectionToDelete, setConnectionToDelete] = useState<number | null>(null);

    const fetchConnections = () => {
        GetConnections().then(setConnections).catch(console.error);
    };

    useEffect(() => {
        fetchConnections();
        GetActiveConnection().then((conn) => {
            if (conn && conn.name !== "") {
                setActiveConnection(conn);
            }
        }).catch(console.error);

        EventsOn("connection_changed", (conn: Connection) => {
            setActiveConnection(conn);
        });
    }, []);

    const handleConnect = (conn: Connection) => {
        Connect(conn).then(() => {
            console.log("Connected successfully!");
        }).catch(err => console.error(err));
    };

    const handleDisconnect = () => {
        Disconnect().then(() => {
            console.log("Disconnected successfully!");
        }).catch(err => console.error(err));
    };

    const handleSaveConnection = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const newConnection = {
            id: 0, // ID is set by the backend
            name: formData.get("name") as string,
            bootstrapServer: formData.get("brokerAddress") as string,
            useSSL: useSSL,
            insecureSkipVerify: formData.get("insecureSkipVerify") === "on",
            caPath: formData.get("caPath") as string,
            certPath: formData.get("certPath") as string,
            keyPath: formData.get("keyPath") as string,
        };

        SaveConnection(newConnection)
            .then(() => {
                fetchConnections(); // Re-fetch connections to update the list
                setDialogOpen(false); // Close the dialog
            })
            .catch(console.error);
    };

    const handleDelete = (id: number) => {
        setConnectionToDelete(id);
        setDeleteConfirmationOpen(true);
    };

    const confirmDelete = () => {
        if (connectionToDelete !== null) {
            DeleteConnection(connectionToDelete)
                .then(() => {
                    fetchConnections();
                    setDeleteConfirmationOpen(false);
                    setConnectionToDelete(null);
                })
                .catch(console.error);
        }
    };

    return (
        <div className="p-8">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Clusters</h1>
                <Dialog open={isDialogOpen} onOpenChange={setDialogOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" /> Add New Connection
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>Add New Kafka Connection</DialogTitle>
                            <DialogDescription>
                                Enter the details for your new Kafka cluster connection.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleSaveConnection}>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="name" className="text-right">
                                        Name
                                    </Label>
                                    <Input id="name" name="name" required className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="brokerAddress" className="text-right">
                                        Broker Address
                                    </Label>
                                    <Input id="brokerAddress" name="brokerAddress" placeholder="localhost:9093" required className="col-span-3" autoCapitalize="off" autoCorrect="off" spellCheck="false" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="useSSL" className="text-right">
                                        Use SSL
                                    </Label>
                                    <Checkbox id="useSSL" checked={useSSL} onCheckedChange={(checked: boolean | "indeterminate") => setUseSSL(checked === true)} className="col-span-3" />
                                </div>
                                {useSSL && (
                                    <>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="insecureSkipVerify" className="text-right">
                                                Insecure Skip Verify
                                            </Label>
                                            <Checkbox id="insecureSkipVerify" name="insecureSkipVerify" className="col-span-3" />
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="caPath" className="text-right">
                                                CA Path
                                            </Label>
                                            <Input id="caPath" name="caPath" placeholder="/path/to/ca.pem" className="col-span-3" autoCapitalize="off" autoCorrect="off" spellCheck="false" />
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="certPath" className="text-right">
                                                Cert Path
                                            </Label>
                                            <Input id="certPath" name="certPath" placeholder="/path/to/cert.pem" className="col-span-3" autoCapitalize="off" autoCorrect="off" spellCheck="false" />
                                        </div>
                                        <div className="grid grid-cols-4 items-center gap-4">
                                            <Label htmlFor="keyPath" className="text-right">
                                                Key Path
                                            </Label>
                                            <Input id="keyPath" name="keyPath" placeholder="/path/to/key.pem" className="col-span-3" autoCapitalize="off" autoCorrect="off" spellCheck="false" />
                                        </div>
                                    </>
                                )}
                            </div>
                            <DialogFooter>
                                <Button type="submit">Save connection</Button>
                            </DialogFooter>
                        </form>
                    </DialogContent>
                </Dialog>
            </div>

            <Dialog open={deleteConfirmationOpen} onOpenChange={setDeleteConfirmationOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Confirm Deletion</DialogTitle>
                        <DialogDescription>
                            Are you sure you want to delete this connection? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteConfirmationOpen(false)}>Cancel</Button>
                        <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {connections.map((conn) => (
                    <Card key={conn.id}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <div className="flex flex-col space-y-1.5">
                                <CardTitle>{conn.name}</CardTitle>
                                <CardDescription>{conn.bootstrapServer}</CardDescription>
                            </div>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(conn.id)}>
                                <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                        </CardHeader>
                        <CardContent>
                            {activeConnection && activeConnection.id === conn.id ? (
                                <Button className="w-full" variant="destructive" onClick={handleDisconnect}>
                                    Disconnect
                                </Button>
                            ) : (
                                <Button className="w-full bg-green-600 hover:bg-green-700" onClick={() => handleConnect(conn)}>
                                    Connect
                                </Button>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div >
    );
}