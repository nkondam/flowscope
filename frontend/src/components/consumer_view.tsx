import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { ListTopics, StartConsuming, StopConsuming } from '../../wailsjs/go/service/KafkaService';
import { service } from "../../wailsjs/go/models";
import { EventsOn, EventsOff } from '../../wailsjs/runtime';

type Topic = service.Topic;

interface Message {
    topic: string;
    partition: string;
    offset: string;
    key: string;
    value: string;
    timestamp: string;
}

export function ConsumerView() {
    const [topics, setTopics] = useState<Topic[]>([]);
    const [selectedTopic, setSelectedTopic] = useState<string>("");
    const [isConsuming, setIsConsuming] = useState(false);
    const [messages, setMessages] = useState<Message[]>([]);
    const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        ListTopics().then(setTopics).catch(console.error);
        return () => {
            // Cleanup on unmount
            StopConsuming();
        };
    }, []);

    useEffect(() => {
        if (messagesEndRef.current) {
            messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages]);

    const handleToggleConsume = () => {
        if (isConsuming) {
            StopConsuming().then(() => {
                setIsConsuming(false);
                EventsOff("message");
            });
        } else {
            if (!selectedTopic) return;
            setMessages([]); // Clear previous messages
            StartConsuming(selectedTopic).then(() => {
                setIsConsuming(true);
                EventsOn("message", (msg: any) => {
                    // msg is map[string]string from backend
                    setMessages((prev) => [...prev, msg as Message]);
                });
            }).catch(console.error);
        }
    };

    return (
        <div className="p-8 h-full flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Consumer</h1>
                <div className="flex items-center gap-4">
                    <div className="w-64">
                        <select
                            className="flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                            value={selectedTopic}
                            onChange={(e) => setSelectedTopic(e.target.value)}
                            disabled={isConsuming}
                        >
                            <option value="" disabled>Select a topic</option>
                            {topics.map((t) => (
                                <option key={t.name} value={t.name}>
                                    {t.name}
                                </option>
                            ))}
                        </select>
                    </div>
                    <Button
                        onClick={handleToggleConsume}
                        variant={isConsuming ? "destructive" : "default"}
                        disabled={!selectedTopic}
                    >
                        {isConsuming ? "Stop Consuming" : "Start Consuming"}
                    </Button>
                </div>
            </div>

            <div className="flex-1 overflow-auto border rounded-md p-4 bg-muted/50 mb-4">
                {messages.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-muted-foreground">
                        {isConsuming ? "Waiting for messages..." : "Select a topic and start consuming to see messages."}
                    </div>
                ) : (
                    <div className="space-y-4">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[180px]">Timestamp</TableHead>
                                    <TableHead className="w-[100px]">Partition</TableHead>
                                    <TableHead className="w-[100px]">Offset</TableHead>
                                    <TableHead className="w-[150px]">Key</TableHead>
                                    <TableHead>Value</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {messages.map((msg, idx) => (
                                    <TableRow
                                        key={idx}
                                        className={`cursor-pointer ${selectedMessage === msg ? "bg-muted" : ""}`}
                                        onClick={() => setSelectedMessage(msg)}
                                    >
                                        <TableCell className="font-medium">{msg.timestamp}</TableCell>
                                        <TableCell>{msg.partition}</TableCell>
                                        <TableCell>{msg.offset}</TableCell>
                                        <TableCell>
                                            <pre className="whitespace-pre-wrap break-all max-w-[150px] text-xs">{msg.key}</pre>
                                        </TableCell>
                                        <TableCell>
                                            <pre className="whitespace-pre-wrap break-all text-xs line-clamp-1">{msg.value}</pre>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                        <div ref={messagesEndRef} />
                    </div>
                )}
            </div>
            {selectedMessage && (
                <div className="h-1/3 border rounded-md p-4 bg-background overflow-auto shadow-inner">
                    <div className="flex justify-between items-center mb-2">
                        <h3 className="font-bold text-lg">Message Details</h3>
                        <Button variant="ghost" size="sm" onClick={() => setSelectedMessage(null)}>Close</Button>
                    </div>
                    <div className="grid grid-cols-2 gap-4 mb-4 text-sm">
                        <div><span className="font-semibold">Topic:</span> {selectedMessage.topic}</div>
                        <div><span className="font-semibold">Partition:</span> {selectedMessage.partition}</div>
                        <div><span className="font-semibold">Offset:</span> {selectedMessage.offset}</div>
                        <div><span className="font-semibold">Timestamp:</span> {selectedMessage.timestamp}</div>
                    </div>
                    <div className="space-y-2">
                        <div>
                            <span className="font-semibold text-sm">Key:</span>
                            <pre className="mt-1 p-2 bg-muted rounded text-sm overflow-x-auto">{selectedMessage.key || "<null>"}</pre>
                        </div>
                        <div>
                            <span className="font-semibold text-sm">Value:</span>
                            <pre className="mt-1 p-2 bg-muted rounded text-sm overflow-x-auto whitespace-pre-wrap">{selectedMessage.value}</pre>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
