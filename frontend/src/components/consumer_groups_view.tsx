import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListConsumerGroups, GetConsumerGroupOffsets, UpdateConsumerGroupOffset } from '../../wailsjs/go/service/KafkaService';
import { service } from "../../wailsjs/go/models";

type ConsumerGroup = service.ConsumerGroup;
type GroupOffset = service.GroupOffset;

export function ConsumerGroupsView() {
    const [groups, setGroups] = useState<ConsumerGroup[]>([]);
    const [selectedGroup, setSelectedGroup] = useState<string | null>(null);
    const [offsets, setOffsets] = useState<GroupOffset[]>([]);
    const [editingOffset, setEditingOffset] = useState<GroupOffset | null>(null);
    const [newOffsetValue, setNewOffsetValue] = useState<string>("");
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

    useEffect(() => {
        ListConsumerGroups().then(setGroups).catch(console.error);
    }, []);

    const handleGroupClick = (groupId: string) => {
        if (selectedGroup === groupId) {
            setSelectedGroup(null);
            setOffsets([]);
        } else {
            setSelectedGroup(groupId);
            GetConsumerGroupOffsets(groupId).then(setOffsets).catch(console.error);
        }
    };

    const handleEditOffset = (offset: GroupOffset) => {
        setEditingOffset(offset);
        setNewOffsetValue(offset.offset.toString());
        setIsEditDialogOpen(true);
    };

    const handleSaveOffset = () => {
        if (selectedGroup && editingOffset) {
            const offsetVal = parseInt(newOffsetValue, 10);
            if (!isNaN(offsetVal)) {
                UpdateConsumerGroupOffset(selectedGroup, editingOffset.topic, editingOffset.partition, offsetVal)
                    .then(() => {
                        // Refresh offsets
                        GetConsumerGroupOffsets(selectedGroup).then(setOffsets).catch(console.error);
                        setIsEditDialogOpen(false);
                    })
                    .catch(console.error);
            }
        }
    };

    return (
        <div className="p-8 h-full flex flex-col">
            <h1 className="text-3xl font-bold mb-6">Consumer Groups</h1>
            <div className="flex-1 overflow-auto border rounded-md p-4 bg-muted/50 mb-4">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Group ID</TableHead>
                            <TableHead>State</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {groups && groups.map((group) => (
                            <TableRow
                                key={group.id}
                                className={`cursor-pointer ${selectedGroup === group.id ? "bg-muted" : ""}`}
                                onClick={() => handleGroupClick(group.id)}
                            >
                                <TableCell className="font-medium">{group.id}</TableCell>
                                <TableCell>{group.state}</TableCell>
                            </TableRow>
                        ))}
                        {(!groups || groups.length === 0) && (
                            <TableRow>
                                <TableCell colSpan={2} className="text-center">No consumer groups found.</TableCell>
                            </TableRow>
                        )}
                    </TableBody>
                </Table>
            </div>

            {selectedGroup && (
                <div className="h-1/2 border rounded-md p-4 bg-background overflow-auto shadow-inner flex flex-col">
                    <div className="flex justify-between items-center mb-4">
                        <h3 className="font-bold text-lg">Offsets for {selectedGroup}</h3>
                        <Button variant="ghost" size="sm" onClick={() => setSelectedGroup(null)}>Close</Button>
                    </div>
                    <div className="flex-1 overflow-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Topic</TableHead>
                                    <TableHead>Partition</TableHead>
                                    <TableHead>Offset</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {offsets.map((offset, idx) => (
                                    <TableRow key={`${offset.topic}-${offset.partition}-${idx}`}>
                                        <TableCell>{offset.topic}</TableCell>
                                        <TableCell>{offset.partition}</TableCell>
                                        <TableCell>{offset.offset}</TableCell>
                                        <TableCell className="text-right">
                                            <Button size="sm" variant="outline" onClick={() => handleEditOffset(offset)}>Edit</Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                                {offsets.length === 0 && (
                                    <TableRow>
                                        <TableCell colSpan={4} className="text-center">No offsets found.</TableCell>
                                    </TableRow>
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            )}

            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Edit Offset</DialogTitle>
                        <DialogDescription>
                            Update the offset for topic <b>{editingOffset?.topic}</b>, partition <b>{editingOffset?.partition}</b>.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-4 items-center gap-4">
                            <Label htmlFor="offset" className="text-right">
                                Offset
                            </Label>
                            <Input
                                id="offset"
                                value={newOffsetValue}
                                onChange={(e) => setNewOffsetValue(e.target.value)}
                                className="col-span-3"
                                type="number"
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button type="submit" onClick={handleSaveOffset}>Save changes</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
