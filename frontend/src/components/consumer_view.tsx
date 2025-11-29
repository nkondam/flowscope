import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { ListTopics, StartConsuming, StopConsuming } from '../../wailsjs/go/service/KafkaService';
import { service } from "../../wailsjs/go/models";
import { EventsOn, EventsOff } from '../../wailsjs/runtime';
import { Play, Square, Trash2, Search, ArrowDown, Copy, Check, Circle } from 'lucide-react';
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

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
    const [filter, setFilter] = useState("");
    const [showScrollButton, setShowScrollButton] = useState(false);
    const [copiedKey, setCopiedKey] = useState(false);
    const [copiedValue, setCopiedValue] = useState(false);

    const scrollViewportRef = useRef<HTMLDivElement>(null);
    const shouldAutoScrollRef = useRef(true);

    useEffect(() => {
        ListTopics().then(setTopics).catch(console.error);
        return () => {
            StopConsuming();
        };
    }, []);

    useEffect(() => {
        if (shouldAutoScrollRef.current && scrollViewportRef.current) {
            scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
        }
    }, [messages]);

    const handleScroll = () => {
        if (scrollViewportRef.current) {
            const { scrollTop, scrollHeight, clientHeight } = scrollViewportRef.current;
            // If user is within 50px of the bottom, enable auto-scroll
            const isAtBottom = scrollHeight - (scrollTop + clientHeight) < 50;
            shouldAutoScrollRef.current = isAtBottom;
            setShowScrollButton(!isAtBottom);
        }
    };

    const scrollToBottom = () => {
        if (scrollViewportRef.current) {
            scrollViewportRef.current.scrollTo({ top: scrollViewportRef.current.scrollHeight, behavior: 'smooth' });
            shouldAutoScrollRef.current = true;
            setShowScrollButton(false);
        }
    };

    const copyToClipboard = (text: string, isKey: boolean) => {
        navigator.clipboard.writeText(text);
        if (isKey) {
            setCopiedKey(true);
            setTimeout(() => setCopiedKey(false), 2000);
        } else {
            setCopiedValue(true);
            setTimeout(() => setCopiedValue(false), 2000);
        }
    };

    const filteredMessages = messages.filter(msg =>
        !filter ||
        msg.key.toLowerCase().includes(filter.toLowerCase()) ||
        msg.value.toLowerCase().includes(filter.toLowerCase())
    );

    const handleToggleConsume = () => {
        if (isConsuming) {
            StopConsuming().then(() => {
                setIsConsuming(false);
                EventsOff("message");
            });
        } else {
            if (!selectedTopic) return;
            setMessages([]);
            setSelectedMessage(null);
            shouldAutoScrollRef.current = true;
            StartConsuming(selectedTopic).then(() => {
                setIsConsuming(true);
                EventsOn("message", (msg: unknown) => {
                    setMessages((prev) => [...prev, msg as Message]);
                });
            }).catch(console.error);
        }
    };

    const clearMessages = () => {
        setMessages([]);
        setSelectedMessage(null);
    };

    return (
        <div className="p-6 h-full flex flex-col gap-4">
            <div className="flex justify-between items-center">
                <h1 className="text-2xl font-bold">Consumer</h1>
                <div className="flex items-center gap-2">
                    <div className="relative w-64">
                        <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
                        <Input
                            placeholder="Filter messages..."
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            className="pl-8 h-9"
                        />
                    </div>
                    <select
                        className="h-9 w-48 rounded-md border border-input bg-background px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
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
                    <Button
                        onClick={handleToggleConsume}
                        variant={isConsuming ? "destructive" : "default"}
                        disabled={!selectedTopic}
                        size="sm"
                        className="w-24"
                    >
                        {isConsuming ? <Square className="mr-2 h-4 w-4" /> : <Play className="mr-2 h-4 w-4" />}
                        {isConsuming ? "Stop" : "Start"}
                    </Button>
                    <Button
                        onClick={clearMessages}
                        variant="outline"
                        size="sm"
                        disabled={messages.length === 0}
                    >
                        <Trash2 className="mr-2 h-4 w-4" />
                        Clear
                    </Button>
                </div>
            </div>

            {/* Top Card: Message Table */}
            <Card className="h-[500px] flex-none flex flex-col shadow-sm relative">
                <CardHeader className="py-1 px-4 border-b bg-blue-500/10 flex flex-row items-center justify-between space-y-0">
                    <CardTitle className="text-sm font-semibold">Messages</CardTitle>
                    <Badge variant={isConsuming ? "default" : "secondary"} className="text-xs font-normal">
                        {isConsuming ? (
                            <span className="flex items-center gap-1 text-green-500"><Circle className="h-2 w-2 fill-current" /> Consuming</span>
                        ) : (
                            <span className="flex items-center gap-1"><Circle className="h-2 w-2" /> Stopped</span>
                        )}
                    </Badge>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-hidden relative">
                    <div
                        ref={scrollViewportRef}
                        onScroll={handleScroll}
                        className="h-full overflow-auto"
                    >
                        <table className="w-full caption-bottom text-sm">
                            <TableHeader className="sticky top-0 bg-background z-10">
                                <TableRow>
                                    <TableHead className="w-[180px]">Timestamp</TableHead>
                                    <TableHead className="w-[80px]">Part</TableHead>
                                    <TableHead className="w-[100px]">Offset</TableHead>
                                    <TableHead className="w-[150px]">Key</TableHead>
                                    <TableHead>Value</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredMessages.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5} className="h-24 text-center text-muted-foreground">
                                            {isConsuming ? (filter ? "No messages match filter" : "Waiting for messages...") : "Select a topic and start consuming."}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredMessages.map((msg, idx) => (
                                        <TableRow
                                            key={idx}
                                            className={`cursor-pointer hover:bg-muted/50 ${selectedMessage === msg ? "bg-muted" : ""}`}
                                            onClick={() => setSelectedMessage(msg)}
                                        >
                                            <TableCell className="font-mono text-xs whitespace-nowrap">{msg.timestamp}</TableCell>
                                            <TableCell className="text-xs">{msg.partition}</TableCell>
                                            <TableCell className="text-xs">{msg.offset}</TableCell>
                                            <TableCell className="font-mono text-xs truncate max-w-[150px]">{msg.key}</TableCell>
                                            <TableCell className="font-mono text-xs truncate max-w-[300px]">{msg.value}</TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </table>
                    </div>
                    {showScrollButton && (
                        <Button
                            size="icon"
                            variant="secondary"
                            className="absolute bottom-4 right-4 rounded-full shadow-lg opacity-90 hover:opacity-100"
                            onClick={scrollToBottom}
                        >
                            <ArrowDown className="h-4 w-4" />
                        </Button>
                    )}
                </CardContent>
            </Card>

            {/* Bottom Card: Message Details */}
            <Card className="h-[300px] flex-none shadow-sm flex flex-col">
                <CardHeader className="py-1 px-4 border-b bg-green-500/10">
                    <CardTitle className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Message Details</CardTitle>
                </CardHeader>
                <CardContent className="p-0 flex-1 overflow-hidden">
                    {selectedMessage ? (
                        <div className="h-full overflow-auto p-4 space-y-4">
                            <div className="grid grid-cols-4 gap-4 text-sm">
                                <div><span className="font-semibold text-muted-foreground">Topic:</span> {selectedMessage.topic}</div>
                                <div><span className="font-semibold text-muted-foreground">Partition:</span> {selectedMessage.partition}</div>
                                <div><span className="font-semibold text-muted-foreground">Offset:</span> {selectedMessage.offset}</div>
                                <div><span className="font-semibold text-muted-foreground">Timestamp:</span> {selectedMessage.timestamp}</div>
                            </div>

                            <div className="grid grid-cols-1 gap-4">
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <div className="font-semibold text-muted-foreground text-sm">Key</div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6"
                                            onClick={() => copyToClipboard(selectedMessage.key, true)}
                                            disabled={!selectedMessage.key}
                                        >
                                            {copiedKey ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                                        </Button>
                                    </div>
                                    <div className="bg-muted/50 p-2 rounded-md font-mono text-xs overflow-x-auto border">
                                        {selectedMessage.key || <span className="text-muted-foreground italic">null</span>}
                                    </div>
                                </div>
                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <div className="font-semibold text-muted-foreground text-sm">Value</div>
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="h-6 w-6"
                                            onClick={() => copyToClipboard(selectedMessage.value, false)}
                                        >
                                            {copiedValue ? <Check className="h-3 w-3 text-green-500" /> : <Copy className="h-3 w-3" />}
                                        </Button>
                                    </div>
                                    <div className="bg-muted/50 p-2 rounded-md font-mono text-xs overflow-x-auto border whitespace-pre-wrap">
                                        {selectedMessage.value}
                                    </div>
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="h-full flex items-center justify-center text-muted-foreground text-sm">
                            Select a message from the table to view details
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
