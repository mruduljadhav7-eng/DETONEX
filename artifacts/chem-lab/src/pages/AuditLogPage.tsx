import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthProvider";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ClipboardList, Search, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const API = import.meta.env.VITE_API_URL ?? "";
const PAGE_SIZE = 50;

interface AuditEntry {
  id: number;
  user_id: number | null;
  username: string;
  action: string;
  platform: string | null;
  formulation_summary: string | null;
  result_summary: string | null;
  timestamp: string;
}

const ACTION_COLORS: Record<string, string> = {
  "ballistics.evaluate":        "border-blue-700/40 text-blue-400",
  "ballistics.optimize":        "border-purple-700/40 text-purple-400",
  "ballistics.sweep":           "border-cyan-700/40 text-cyan-400",
  "auth.login":                 "border-emerald-700/40 text-emerald-400",
  "auth.logout":                "border-white/20 text-white/40",
};

function actionColor(action: string): string {
  return ACTION_COLORS[action] ?? "border-white/20 text-white/50";
}

export default function AuditLogPage() {
  const { user } = useAuth();
  const [username, setUsername] = useState("");
  const [action, setAction] = useState("");
  const [page, setPage] = useState(0);

  const { data, isLoading, refetch } = useQuery<{ items: AuditEntry[]; total: number }>({
    queryKey: ["audit-log", username, action, page],
    queryFn: async () => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
        ...(username ? { username } : {}),
        ...(action ? { action } : {}),
      });
      const res = await fetch(`${API}/api/admin/audit?${params.toString()}`, {
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to fetch audit log");
      return res.json() as Promise<{ items: AuditEntry[]; total: number }>;
    },
  });

  if (!user || (user.role !== "admin" && user.role !== "senior_analyst")) {
    return (
      <div className="pt-[84px] pb-[22px] flex items-center justify-center min-h-screen">
        <p className="text-white/40 text-sm">Insufficient permissions.</p>
      </div>
    );
  }

  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  return (
    <div className="pt-[84px] pb-[22px] px-6 min-h-screen">
      <div className="max-w-6xl mx-auto mt-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <ClipboardList className="w-5 h-5 text-[hsl(213,57%,68%)]" />
            <h1 className="text-lg font-semibold text-white">Audit Log</h1>
            {total > 0 && (
              <span className="text-xs text-white/30">
                {total.toLocaleString()} records
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2 mb-4">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
            <Input
              placeholder="Filter by username…"
              value={username}
              onChange={(e) => { setUsername(e.target.value); setPage(0); }}
              className="pl-8 h-8 text-xs bg-white/5 border-white/10 text-white/80 placeholder:text-white/30"
            />
          </div>
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/30" />
            <Input
              placeholder="Filter by action…"
              value={action}
              onChange={(e) => { setAction(e.target.value); setPage(0); }}
              className="pl-8 h-8 text-xs bg-white/5 border-white/10 text-white/80 placeholder:text-white/30"
            />
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="h-8 text-xs text-white/50 hover:text-white/80"
            onClick={() => void refetch()}
          >
            Refresh
          </Button>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                <TableHead className="text-white/50 text-xs w-36">Timestamp</TableHead>
                <TableHead className="text-white/50 text-xs w-28">User</TableHead>
                <TableHead className="text-white/50 text-xs w-44">Action</TableHead>
                <TableHead className="text-white/50 text-xs w-28">Platform</TableHead>
                <TableHead className="text-white/50 text-xs">Formulation</TableHead>
                <TableHead className="text-white/50 text-xs">Result</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-white/30 text-xs py-8">
                    Loading…
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-white/30 text-xs py-8">
                    No audit records found.
                  </TableCell>
                </TableRow>
              ) : items.map((entry) => (
                <TableRow key={entry.id} className="border-white/10 hover:bg-white/5">
                  <TableCell className="text-xs text-white/40 font-mono">
                    {new Date(entry.timestamp).toLocaleString()}
                  </TableCell>
                  <TableCell className="text-xs text-white/70 font-medium">
                    {entry.username}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("text-[10px] px-1.5 font-mono", actionColor(entry.action))}>
                      {entry.action}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-xs text-white/40">
                    {entry.platform ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-white/50 max-w-[200px] truncate">
                    {entry.formulation_summary ?? "—"}
                  </TableCell>
                  <TableCell className="text-xs text-white/50 max-w-[200px] truncate">
                    {entry.result_summary ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-3">
            <span className="text-xs text-white/30">
              Page {page + 1} of {totalPages}
            </span>
            <div className="flex gap-1">
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-white/40"
                disabled={page === 0}
                onClick={() => setPage((p) => p - 1)}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-white/40"
                disabled={page >= totalPages - 1}
                onClick={() => setPage((p) => p + 1)}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
