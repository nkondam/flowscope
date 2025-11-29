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
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ListConsumerGroups, GetConsumerGroupOffsets, UpdateConsumerGroupOffset } from '../../wailsjs/go/service/KafkaService';

import { MoreHorizontal, Loader2 } from 'lucide-react';



interface FlatGroupRow {
    groupId: string;
    state: string;
    topic: string;
    partition: number;
    offset: number;
}

export function ConsumerGroupsView() {
    const [rows, setRows] = useState<FlatGroupRow[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [editingRow, setEditingRow] = useState<FlatGroupRow | null>(null);
    const [newOffsetValue, setNewOffsetValue] = useState<string>("");
    const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

    const fetchData = async () => {
        setIsLoading(true);
        try {
            const groups = await ListConsumerGroups();
            const newRows: FlatGroupRow[] = [];

            for (const group of groups) {
                try {
                    const offsets = await GetConsumerGroupOffsets(group.id);
                    if (offsets && offsets.length > 0) {
                        for (const offset of offsets) {
                            newRows.push({
                                groupId: group.id,
                                state: group.state,
                                topic: offset.topic,
                                partition: offset.partition,
                                offset: offset.offset,
                            });
                        }
                    } else {
                        // Group with no offsets? Show at least the group info
                        newRows.push({
                            groupId: group.id,
                            state: group.state,
                            topic: "-",
                            partition: -1,
                            offset: -1,
                        });
                    }
                } catch (err) {
                    console.error(`Failed to fetch offsets for group ${group.id}:`, err);
                }
            }
            setRows(newRows);
        } catch (err) {
            console.error("Failed to list consumer groups:", err);
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const handleEditOffset = (row: FlatGroupRow) => {
        setEditingRow(row);
        setNewOffsetValue(row.offset.toString());
        setIsEditDialogOpen(true);
    };

    const handleSaveOffset = () => {
        if (editingRow) {
            const offsetVal = parseInt(newOffsetValue, 10);
            if (!isNaN(offsetVal)) {
                UpdateConsumerGroupOffset(editingRow.groupId, editingRow.topic, editingRow.partition, offsetVal)
                    .then(() => {
                        setIsEditDialogOpen(false);
                        fetchData(); // Refresh data
                    })
                    .catch(console.error);
            }
        }
    };

    return (
        <div className="p-8 h-full flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Consumer Groups</h1>
                <Button variant="outline" onClick={fetchData} disabled={isLoading}>
                    {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                    Refresh
                </Button>
            </div>

            <div className="flex-1 overflow-auto border rounded-md p-4 bg-muted/50">
                <Table>
                    <TableHeader>
                        <TableRow>
                            <TableHead>Group ID</TableHead>
                            <TableHead>State</TableHead>
                            <TableHead>Topic</TableHead>
                            <TableHead>Partition</TableHead>
                            <TableHead>Offset</TableHead>
                            <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>
                    <TableBody>
                        {rows.length === 0 && !isLoading ? (
                            <TableRow>
                                <TableCell colSpan={6} className="text-center h-24 text-muted-foreground">
                                    No consumer groups found.
                                </TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row, idx) => (
                                <TableRow key={`${row.groupId}-${row.topic}-${row.partition}-${idx}`}>
                                    <TableCell className="font-medium">{row.groupId}</TableCell>
                                    <TableCell>{row.state}</TableCell>
                                    <TableCell>{row.topic !== "-" ? row.topic : <span className="text-muted-foreground italic">N/A</span>}</TableCell>
                                    <TableCell>{row.partition !== -1 ? row.partition : <span className="text-muted-foreground italic">N/A</span>}</TableCell>
                                    <TableCell>{row.offset !== -1 ? row.offset : <span className="text-muted-foreground italic">N/A</span>}</TableCell>
                                    <TableCell className="text-right">
                                        {row.topic !== "-" && (
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" className="h-8 w-8 p-0">
                                                        <span className="sr-only">Open menu</span>
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem onClick={() => handleEditOffset(row)}>
                                                        Edit Offset
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        )}
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
                <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                        <DialogTitle>Edit Offset</DialogTitle>
                        <DialogDescription>
                            Update the offset for group <b>{editingRow?.groupId}</b>, topic <b>{editingRow?.topic}</b>, partition <b>{editingRow?.partition}</b>.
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
