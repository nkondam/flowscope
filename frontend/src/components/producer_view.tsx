import { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ListTopics, ProduceMessage } from '../../wailsjs/go/service/KafkaService';
import { service } from "../../wailsjs/go/models";
import { Loader2, Plus, Trash2, CheckCircle2, AlertCircle, Braces } from 'lucide-react';
import { cn } from "@/lib/utils";

type Topic = service.Topic;

const formSchema = z.object({
    topic: z.string().min(1, "Topic is required"),
    key: z.string().optional(),
    value: z.string().min(1, "Message value is required"),
    headers: z.array(z.object({
        key: z.string().min(1, "Header key is required"),
        value: z.string().min(1, "Header value is required")
    })).optional()
});

type FormValues = z.infer<typeof formSchema>;

export function ProducerView() {
    const [topics, setTopics] = useState<Topic[]>([]);
    const [status, setStatus] = useState<{ type: 'success' | 'error', message: string } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const form = useForm<FormValues>({
        resolver: zodResolver(formSchema),
        defaultValues: {
            topic: "",
            key: "",
            value: "",
            headers: []
        }
    });

    const { fields, append, remove } = useFieldArray({
        control: form.control,
        name: "headers"
    });

    useEffect(() => {
        ListTopics().then(setTopics).catch(console.error);
    }, []);

    const onSubmit = async (data: FormValues) => {
        setIsSubmitting(true);
        setStatus(null);
        try {
            // TODO: Pass headers when backend supports it
            await ProduceMessage(data.topic, data.key || "", data.value);
            setStatus({ type: 'success', message: `Message sent to topic ${data.topic}` });
            form.reset({ ...data, value: "" }); // Keep topic and key, clear value
        } catch (err: unknown) {
            console.error(err);
            setStatus({ type: 'error', message: err instanceof Error ? err.message : String(err) });
        } finally {
            setIsSubmitting(false);
        }
    };

    const formatJSON = () => {
        try {
            const currentValue = form.getValues("value");
            if (!currentValue) return;
            const parsed = JSON.parse(currentValue);
            form.setValue("value", JSON.stringify(parsed, null, 2));
        } catch {
            // Ignore invalid JSON
        }
    };

    return (
        <div className="p-8 max-w-5xl mx-auto">
            <Card>
                <CardHeader>
                    <CardTitle>Produce Message</CardTitle>
                    <CardDescription>Send messages to your Kafka topics</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="topic">Topic</Label>
                            <select
                                id="topic"
                                {...form.register("topic")}
                                className={cn(
                                    "flex h-10 w-full items-center justify-between rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                                    form.formState.errors.topic && "border-destructive focus:ring-destructive"
                                )}
                            >
                                <option value="" disabled>Select a topic</option>
                                {topics.map((t) => (
                                    <option key={t.name} value={t.name}>
                                        {t.name}
                                    </option>
                                ))}
                            </select>
                            {form.formState.errors.topic && (
                                <p className="text-sm text-destructive">{form.formState.errors.topic.message}</p>
                            )}
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="key">Key (Optional)</Label>
                            <Input
                                id="key"
                                {...form.register("key")}
                                placeholder="Message Key"
                            />
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between items-center">
                                <Label htmlFor="headers">Headers (Optional)</Label>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => append({ key: "", value: "" })}
                                >
                                    <Plus className="h-4 w-4 mr-1" /> Add Header
                                </Button>
                            </div>
                            <div className="space-y-2">
                                {fields.map((field, index) => (
                                    <div key={field.id} className="flex gap-2 items-start">
                                        <div className="flex-1">
                                            <Input
                                                {...form.register(`headers.${index}.key`)}
                                                placeholder="Key"
                                                className={cn(form.formState.errors.headers?.[index]?.key && "border-destructive")}
                                            />
                                        </div>
                                        <div className="flex-1">
                                            <Input
                                                {...form.register(`headers.${index}.value`)}
                                                placeholder="Value"
                                                className={cn(form.formState.errors.headers?.[index]?.value && "border-destructive")}
                                            />
                                        </div>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon"
                                            onClick={() => remove(index)}
                                            className="text-destructive hover:text-destructive/90 hover:bg-destructive/10"
                                        >
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="space-y-2">
                            <div className="flex justify-between items-center">
                                <Label htmlFor="value">Value</Label>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={formatJSON}
                                    title="Format JSON"
                                >
                                    <Braces className="h-4 w-4 mr-1" /> Format JSON
                                </Button>
                            </div>
                            <textarea
                                id="value"
                                {...form.register("value")}
                                placeholder="Message Value"
                                className={cn(
                                    "flex min-h-[200px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
                                    form.formState.errors.value && "border-destructive focus-visible:ring-destructive"
                                )}
                            />
                            {form.formState.errors.value && (
                                <p className="text-sm text-destructive">{form.formState.errors.value.message}</p>
                            )}
                        </div>

                        {status && (
                            <div className={cn(
                                "p-4 rounded-md flex items-center gap-2",
                                status.type === 'success' ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-300" : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
                            )}>
                                {status.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
                                <p>{status.message}</p>
                            </div>
                        )}

                        <Button type="submit" className="w-full" disabled={isSubmitting}>
                            {isSubmitting ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Sending...
                                </>
                            ) : (
                                "Send Message"
                            )}
                        </Button>
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
