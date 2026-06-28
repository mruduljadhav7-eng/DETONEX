import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/components/auth/AuthProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "sonner";
import { UserPlus, Pencil, Trash2, ShieldCheck, Users } from "lucide-react";
import { cn } from "@/lib/utils";

const API = import.meta.env.VITE_API_URL ?? "";

interface User {
  id: number;
  username: string;
  role: "analyst" | "senior_analyst" | "admin";
  active: boolean;
  created_at: string;
}

type Role = User["role"];

const ROLE_LABELS: Record<Role, string> = {
  analyst:        "Analyst",
  senior_analyst: "Senior Analyst",
  admin:          "Administrator",
};

const ROLE_COLORS: Record<Role, string> = {
  analyst:        "border-blue-700/40 text-blue-400",
  senior_analyst: "border-purple-700/40 text-purple-400",
  admin:          "border-amber-700/40 text-amber-400",
};

async function fetchUsers(): Promise<User[]> {
  const res = await fetch(`${API}/api/admin/users`, { credentials: "include" });
  if (!res.ok) throw new Error("Failed to fetch users");
  const data = await res.json() as { users: User[] };
  return data.users;
}

export default function UserManagementPage() {
  const { user } = useAuth();
  const qc = useQueryClient();

  const [addOpen, setAddOpen] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newRole, setNewRole] = useState<Role>("analyst");

  const { data: users = [], isLoading } = useQuery<User[]>({
    queryKey: ["admin-users"],
    queryFn: fetchUsers,
  });

  const createMutation = useMutation({
    mutationFn: async (payload: { username: string; password: string; role: Role }) => {
      const res = await fetch(`${API}/api/admin/users`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const data = await res.json() as { error?: string };
        throw new Error(data.error ?? "Failed to create user");
      }
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("User created");
      setAddOpen(false);
      setNewUsername("");
      setNewPassword("");
      setNewRole("analyst");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, ...payload }: { id: number; role?: Role; active?: boolean }) => {
      const res = await fetch(`${API}/api/admin/users/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error("Failed to update user");
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("User updated");
      setEditUser(null);
    },
    onError: (err: Error) => toast.error(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await fetch(`${API}/api/admin/users/${id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete user");
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["admin-users"] });
      toast.success("User deleted");
    },
    onError: (err: Error) => toast.error(err.message),
  });

  if (user?.role !== "admin") {
    return (
      <div className="pt-[84px] pb-[22px] flex items-center justify-center min-h-screen">
        <p className="text-white/40 text-sm">Administrators only.</p>
      </div>
    );
  }

  return (
    <div className="pt-[84px] pb-[22px] px-6 min-h-screen">
      <div className="max-w-4xl mx-auto mt-8">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-[hsl(213,57%,68%)]" />
            <h1 className="text-lg font-semibold text-white">User Management</h1>
          </div>
          <Button
            size="sm"
            onClick={() => setAddOpen(true)}
            className="bg-[hsl(213,57%,40%)] hover:bg-[hsl(213,57%,48%)] text-white text-xs"
          >
            <UserPlus className="w-3.5 h-3.5 mr-1.5" />
            Add User
          </Button>
        </div>

        <div className="rounded-xl border border-white/10 bg-white/5 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="border-white/10 hover:bg-transparent">
                <TableHead className="text-white/50 text-xs">Username</TableHead>
                <TableHead className="text-white/50 text-xs">Role</TableHead>
                <TableHead className="text-white/50 text-xs">Status</TableHead>
                <TableHead className="text-white/50 text-xs">Created</TableHead>
                <TableHead className="text-white/50 text-xs text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-white/30 text-xs py-8">
                    Loading…
                  </TableCell>
                </TableRow>
              ) : users.map((u) => (
                <TableRow key={u.id} className="border-white/10 hover:bg-white/5">
                  <TableCell className="text-sm text-white/80 font-medium">
                    <div className="flex items-center gap-1.5">
                      {u.username}
                      {u.id === user.id && (
                        <span className="text-[10px] text-white/30">(you)</span>
                      )}
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className={cn("text-[10px] px-1.5", ROLE_COLORS[u.role])}>
                      {ROLE_LABELS[u.role]}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <span className={cn("text-xs", u.active ? "text-emerald-400" : "text-white/30")}>
                      {u.active ? "Active" : "Inactive"}
                    </span>
                  </TableCell>
                  <TableCell className="text-xs text-white/40">
                    {new Date(u.created_at).toLocaleDateString()}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-white/40 hover:text-white/80"
                        onClick={() => setEditUser(u)}
                      >
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-red-500/40 hover:text-red-400"
                        disabled={u.id === user.id}
                        onClick={() => {
                          if (confirm(`Delete user "${u.username}"?`)) {
                            deleteMutation.mutate(u.id);
                          }
                        }}
                      >
                        <Trash2 className="w-3 h-3" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent className="bg-[hsl(220,15%,11%)] border-white/10 text-white max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-[hsl(213,57%,68%)]" />
              Add User
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label className="text-xs text-white/60">Username</Label>
              <Input
                value={newUsername}
                onChange={(e) => setNewUsername(e.target.value)}
                className="bg-white/5 border-white/10 text-white text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-white/60">Password</Label>
              <Input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="bg-white/5 border-white/10 text-white text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-white/60">Role</Label>
              <Select value={newRole} onValueChange={(v) => setNewRole(v as Role)}>
                <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-[hsl(220,15%,13%)] border-white/10">
                  {Object.entries(ROLE_LABELS).map(([v, label]) => (
                    <SelectItem key={v} value={v} className="text-white/80 focus:bg-white/10 text-sm">
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" className="text-white/60" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button
              className="bg-[hsl(213,57%,40%)] hover:bg-[hsl(213,57%,48%)] text-white text-xs"
              disabled={!newUsername || !newPassword || createMutation.isPending}
              onClick={() => createMutation.mutate({ username: newUsername, password: newPassword, role: newRole })}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {editUser && (
        <Dialog open onOpenChange={() => setEditUser(null)}>
          <DialogContent className="bg-[hsl(220,15%,11%)] border-white/10 text-white max-w-sm">
            <DialogHeader>
              <DialogTitle className="text-base flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[hsl(213,57%,68%)]" />
                Edit {editUser.username}
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1.5">
                <Label className="text-xs text-white/60">Role</Label>
                <Select
                  value={editUser.role}
                  onValueChange={(v) => setEditUser({ ...editUser, role: v as Role })}
                >
                  <SelectTrigger className="bg-white/5 border-white/10 text-white text-sm">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-[hsl(220,15%,13%)] border-white/10">
                    {Object.entries(ROLE_LABELS).map(([v, label]) => (
                      <SelectItem key={v} value={v} className="text-white/80 focus:bg-white/10 text-sm">
                        {label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="active"
                  checked={editUser.active}
                  onChange={(e) => setEditUser({ ...editUser, active: e.target.checked })}
                  className="accent-[hsl(213,57%,68%)]"
                />
                <Label htmlFor="active" className="text-xs text-white/60 cursor-pointer">
                  Account active
                </Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="ghost" className="text-white/60" onClick={() => setEditUser(null)}>
                Cancel
              </Button>
              <Button
                className="bg-[hsl(213,57%,40%)] hover:bg-[hsl(213,57%,48%)] text-white text-xs"
                disabled={updateMutation.isPending}
                onClick={() => updateMutation.mutate({ id: editUser.id, role: editUser.role, active: editUser.active })}
              >
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
