import { useState, useEffect, type FormEvent } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PlusCircle, Trash2 } from 'lucide-react';
import { CreateTopic, ListTopics, DeleteTopic } from '../../wailsjs/go/service/KafkaService';
import { service } from "../../wailsjs/go/models";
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

type Topic = service.Topic;


export function TopicsView() {
    const [topics, setTopics] = useState<Topic[]>([]);
    const [isDialogOpen, setDialogOpen] = useState(false);
    const [deleteConfirmationOpen, setDeleteConfirmationOpen] = useState(false);
    const [topicToDelete, setTopicToDelete] = useState<string | null>(null);

    const fetchTopics = () => {
        ListTopics().then(setTopics).catch(console.error);
    };

    useEffect(() => {
        fetchTopics();
    }, []);

    const handleCreateTopic = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        const name = formData.get("name") as string;
        const partitions = parseInt(formData.get("partitions") as string, 10);
        const replicationFactor = parseInt(formData.get("replicationFactor") as string, 10);

        CreateTopic(name, partitions, replicationFactor)
            .then(() => {
                fetchTopics();
                setDialogOpen(false);
            })
            .catch(console.error);
    };

    const handleDelete = (name: string) => {
        setTopicToDelete(name);
        setDeleteConfirmationOpen(true);
    };

    const confirmDelete = () => {
        if (topicToDelete) {
            DeleteTopic(topicToDelete)
                .then(() => {
                    // Optimistically update the UI
                    setTopics((prevTopics) => prevTopics.filter((t) => t.name !== topicToDelete));
                    setDeleteConfirmationOpen(false);
                    setTopicToDelete(null);
                    // Fetch topics again to be sure, but the UI is already updated
                    // fetchTopics();
                })
                .catch(console.error);
        }
    };

    return (
        <div className="p-8">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Topics</h1>
                <Dialog open={isDialogOpen} onOpenChange={setDialogOpen}>
                    <DialogTrigger asChild>
                        <Button>
                            <PlusCircle className="mr-2 h-4 w-4" /> Create New Topic
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                        <DialogHeader>
                            <DialogTitle>Create New Topic</DialogTitle>
                            <DialogDescription>
                                Enter the details for the new topic.
                            </DialogDescription>
                        </DialogHeader>
                        <form onSubmit={handleCreateTopic}>
                            <div className="grid gap-4 py-4">
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="name" className="text-right">
                                        Name
                                    </Label>
                                    <Input id="name" name="name" required className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="partitions" className="text-right">
                                        Partitions
                                    </Label>
                                    <Input id="partitions" name="partitions" type="number" defaultValue="1" min="1" required className="col-span-3" />
                                </div>
                                <div className="grid grid-cols-4 items-center gap-4">
                                    <Label htmlFor="replicationFactor" className="text-right">
                                        Replication Factor
                                    </Label>
                                    <Input id="replicationFactor" name="replicationFactor" type="number" defaultValue="1" min="1" required className="col-span-3" />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button type="submit">Create Topic</Button>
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
                            Are you sure you want to delete topic "{topicToDelete}"? This action cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteConfirmationOpen(false)}>Cancel</Button>
                        <Button variant="destructive" onClick={confirmDelete}>Delete</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {topics.map((topic) => (
                    <Card key={topic.name}>
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle>{topic.name}</CardTitle>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(topic.name)}>
                                <Trash2 className="h-4 w-4 text-red-500" />
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <p>Partitions: {topic.numPartitions}</p>
                            <p>Replication Factor: {topic.replicationFactor}</p>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>
    );
}   