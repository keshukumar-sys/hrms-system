'use client';

import { Suspense, useMemo, useState } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Plus, Search, Users, UserX, UserCheck, Trash2, Lock, Unlock } from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { StatusBadge } from '@/components/shared/status-badge';
import { EmptyState } from '@/components/shared/empty-state';
import {
  useCreateEmployee,
  useDepartments,
  useEmployees,
  useDeactivateEmployee,
  useDeleteEmployee,
  useReactivateEmployee,
  useBlockedAccounts,
  useBlockAccount,
  useUnblockAccount,
} from '@/features/employees/use-employees';
import { initials } from '@/lib/utils';
import { useAuthStore } from '@/lib/auth-store';

const emptyForm = {
  email: '',
  personalEmail: '',
  firstName: '',
  lastName: '',
  phone: '',
  dateOfBirth: '',
  gender: '',
  emergencyContact: '',
  emergencyAddress: '',
  dateOfJoining: new Date().toISOString().slice(0, 10),
  employmentType: 'FULL_TIME',
  departmentId: '',
  designationId: '',
  managerId: '',
  skipLevelManagerId: '',
  location: '',
  monthlySalary: '',
  salaryCurrency: 'INR',
  payrollEligible: true,
  roleNames: ['EMPLOYEE'],
};

const roleOptions = [
  ['EMPLOYEE', 'Employee'],
  ['MANAGER', 'Manager'],
  ['LEADERSHIP', 'Leadership'],
];

function EmployeesContent() {
  const [search, setSearch] = useState('');
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const initialPage = Math.max(
    1,
    Number(searchParams.get('page') ?? '1') || 1
  );

  const [page, setPageState] = useState(initialPage);
  const setPage = (next: number | ((current: number) => number)) => {
    setPageState((current) => {
      const value =
        typeof next === 'function' ? next(current) : next;

      const params = new URLSearchParams(searchParams.toString());

      if (value <= 1) {
        params.delete('page');
      } else {
        params.set('page', String(value));
      }

      router.replace(
        `${pathname}${params.toString() ? `?${params.toString()}` : ''}`,
        { scroll: false }
      );

      return value;
    });
  };

  const [includeExited, setIncludeExited] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [actionEmployee, setActionEmployee] = useState<any>(null);
  const [actionType, setActionType] = useState<
    'deactivate' | 'reactivate' | 'delete' | null
  >(null);

  const { data, isLoading } = useEmployees(
    search,
    20,
    page,
    includeExited
  );

  const { data: departments } = useDepartments();
  const { data: managers } = useEmployees('', 100, 1, false);

  const createEmployee = useCreateEmployee();

  const canManage = useAuthStore((s) =>
    s.hasRole('HR_ADMIN', 'SUPER_ADMIN')
  );
  const [showBlockedAccounts, setShowBlockedAccounts] = useState(false);

const {
  data: blockedAccounts,
  isLoading: blockedAccountsLoading,
} = useBlockedAccounts(canManage && showBlockedAccounts);

const blockAccount = useBlockAccount();
const unblockAccount = useUnblockAccount();

  const selectedDepartment = useMemo(
    () =>
      departments?.find(
        (d: any) => d.id === form.departmentId
      ),
    [departments, form.departmentId]
  );

  const update = (key: string, value: string) =>
    setForm((f) => ({
      ...f,
      [key]: value,
      ...(key === 'departmentId'
        ? { designationId: '' }
        : {}),
    }));

  const deactivate = useDeactivateEmployee(
    actionEmployee?.id ?? ''
  );
  const reactivate = useReactivateEmployee(
    actionEmployee?.id ?? ''
  );
  const remove = useDeleteEmployee(
    actionEmployee?.id ?? ''
  );

  const closeAction = () => {
    setActionEmployee(null);
    setActionType(null);
  };

  const doAction = () => {
    if (!actionEmployee || !actionType) return;

    if (actionType === 'deactivate') {
      deactivate.mutate(actionEmployee.id, {
        onSuccess: () => closeAction(),
      });
    }

    if (actionType === 'reactivate') {
      reactivate.mutate(actionEmployee.id, {
        onSuccess: () => closeAction(),
      });
    }

    if (actionType === 'delete') {
      remove.mutate(actionEmployee.id, {
        onSuccess: () => closeAction(),
      });
    }
  };

  return (
    <AppShell title="Employees">
      <Card>
        <CardHeader className="gap-4 md:flex-row md:items-center md:justify-between md:space-y-0">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-4 w-4 text-primary" />
            Employee directory
          </CardTitle>

          <div className="flex w-full flex-col gap-2 sm:flex-row md:w-auto">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                className="pl-8"
                placeholder="Search by name, code, email..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
            </div>

            <Button
              variant="outline"
              onClick={() => {
                setIncludeExited((v) => !v);
                setPage(1);
              }}
            >
              {includeExited ? 'Active only' : 'Show inactive'}
            </Button>

            {canManage && (
              <Button
                onClick={() => {
                  setForm({ ...emptyForm });
                  setOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Add employee
              </Button>
            )}
            {canManage && (
              <Button
                variant="outline"
                onClick={() => setShowBlockedAccounts((v) => !v)}
              >
                <Lock className="h-4 w-4 mr-2"/>
                {showBlockedAccounts ? 'Hide Blocked Accounts' : 'Blocked Accounts'}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent>
          {canManage && showBlockedAccounts && (
            <div className="mb-6 rounded-lg border p-4">
              <h3 className="mb-3 font-semibold">Blocked Accounts</h3>

              {blockedAccountsLoading ? (
                <p className="text-sm text-muted-foreground">
                  Loading blocked accounts...
                </p>
              ) : !blockedAccounts?.length ? (
                <p className="text-sm text-muted-foreground">
                  No blocked accounts found.
                </p>
              ) : (
                <div className="space-y-3">
                  {blockedAccounts.map((account: any) => (
                    <div
                      key={account.id}
                      className="flex flex-col justify-between gap-3 rounded-md border p-3 sm:flex-row sm:items-center"
                    >
                      <div>
                        <p className="font-medium">{account.email}</p>
                        <p className="text-xs text-muted-foreground">
                          Failed attempts: {account.failedLoginCount}
                          {account.isBlocked
                            ? ' · Manually blocked'
                            : ' · Temporarily locked'}
                        </p>
                      </div>

                      {account.isBlocked && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={unblockAccount.isPending}
                          onClick={() => unblockAccount.mutate(account.id)}
                        >
                          <Unlock className="mr-2 h-4 w-4" />
                          Unblock
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {isLoading ? (
            <div className="h-40 animate-pulse rounded-md bg-muted" />
          ) : !data?.data?.length ? (
            <EmptyState
              icon={Users}
              title="No employees found"
            />
          ) : (
            <div className="overflow-x-auto">
              <Table className="min-w-[1000px]">
                <TableHeader>
                  <TableRow>
                    <TableHead>Employee</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Designation</TableHead>
                    <TableHead>Manager</TableHead>
                    <TableHead>Employment</TableHead>
                    <TableHead>Account</TableHead>
                    <TableHead>Status</TableHead>
                    {canManage && (
                      <TableHead className="text-right">
                        Actions
                      </TableHead>
                    )}
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {data.data.map((emp: any) => (
                    <TableRow key={emp.id}>
                      <TableCell>
                        <Link
                          href={`/employees/${emp.id}?returnPage=${page}`}
                          onClick={() => {
                            if (typeof window !== 'undefined') {
                              window.sessionStorage.setItem(
                                'hrms-employees-return-page',
                                String(page),
                              );
                            }
                          }}
                          className="flex items-center gap-2"
                        >
                          <Avatar className="h-7 w-7">
                            <AvatarFallback>
                              {initials(
                                emp.firstName,
                                emp.lastName
                              )}
                            </AvatarFallback>
                          </Avatar>

                          <div>
                            <p className="text-sm font-medium">
                              {emp.firstName} {emp.lastName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {emp.employeeCode}
                            </p>
                          </div>
                        </Link>
                      </TableCell>

                      <TableCell>
                        {emp.department?.name ?? '-'}
                      </TableCell>

                      <TableCell>
                        {emp.designation?.title ?? '-'}
                      </TableCell>

                      <TableCell>
                        {emp.manager
                          ? `${emp.manager.firstName} ${emp.manager.lastName}`
                          : '-'}
                      </TableCell>

                      <TableCell>
                        {String(
                          emp.employmentType ?? 'FULL_TIME'
                        ).replace('_', ' ')}
                      </TableCell>

                      <TableCell>
                        {emp.user?.mustChangePassword ? (
                          <StatusBadge status="PENDING" />
                        ) : (
                          <StatusBadge status="ACTIVE" />
                        )}
                      </TableCell>

                      <TableCell>
                        <StatusBadge
                          status={emp.employmentStatus}
                        />
                      </TableCell>

                      {canManage && (
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            {emp.employmentStatus === 'EXITED' ? (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Reactivate employee"
                                onClick={() => {
                                  setActionEmployee(emp);
                                  setActionType('reactivate');
                                }}
                              >
                                <UserCheck className="h-4 w-4" />
                              </Button>
                            ) : (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Deactivate employee"
                                onClick={() => {
                                  setActionEmployee(emp);
                                  setActionType('deactivate');
                                }}
                              >
                                <UserX className="h-4 w-4" />
                              </Button>
                            )}

                            {emp.user?.id && (
                              <Button
                                size="icon"
                                variant="ghost"
                                title="Block account"
                                disabled={blockAccount.isPending}
                                onClick={() => blockAccount.mutate(emp.user.id)}
                              >
                                <Lock className="h-4 w-4" />
                              </Button>
                            )}

                            <Button
                              size="icon"
                              variant="ghost"
                              title="Delete employee"
                              onClick={() => {
                                setActionEmployee(emp);
                                setActionType('delete');
                              }}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {data?.meta?.totalPages > 1 && (
            <div className="mt-4 flex flex-col gap-3 border-t pt-4 text-sm sm:flex-row sm:items-center sm:justify-between">
              <span className="text-muted-foreground">
                Page {data.meta.page} of {data.meta.totalPages} ·{' '}
                {data.meta.total} employees
              </span>

              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() =>
                    setPage((p) => p - 1)
                  }
                >
                  Previous
                </Button>

                <Button
                  variant="outline"
                  size="sm"
                  disabled={
                    page >= data.meta.totalPages
                  }
                  onClick={() =>
                    setPage((p) => p + 1)
                  }
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>Add employee</DialogTitle>
            <DialogDescription>
              Create the employee record and send an account activation email.
            </DialogDescription>
          </DialogHeader>

          <form
            className="grid max-h-[70vh] gap-4 overflow-y-auto pr-1 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              createEmployee.mutate(
                {
                  ...form,
                  dateOfBirth: form.dateOfBirth || undefined,
                  personalEmail: form.personalEmail || undefined,
                  phone: form.phone || undefined,
                  gender: form.gender || undefined,
                  emergencyContact: form.emergencyContact || undefined,
                  emergencyAddress: form.emergencyAddress || undefined,
                  departmentId: form.departmentId || undefined,
                  designationId: form.designationId || undefined,
                  managerId: form.managerId || undefined,
                  skipLevelManagerId: form.skipLevelManagerId || undefined,
                  location: form.location || undefined,
                  monthlySalary:
                    form.monthlySalary === ''
                      ? undefined
                      : Number(form.monthlySalary),
                  roleNames: form.roleNames,
                },
                {
                  onSuccess: () => {
                    setOpen(false);
                    setForm({ ...emptyForm });
                    setPage(1);
                  },
                },
              );
            }}
          >
            <div>
              <Label>Work email</Label>
              <Input
                type="email"
                value={form.email}
                onChange={(e) => update('email', e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Personal email</Label>
              <Input
                type="email"
                value={form.personalEmail}
                onChange={(e) => update('personalEmail', e.target.value)}
              />
            </div>
            <div>
              <Label>First name</Label>
              <Input
                value={form.firstName}
                onChange={(e) => update('firstName', e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Last name</Label>
              <Input
                value={form.lastName}
                onChange={(e) => update('lastName', e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Phone</Label>
              <Input
                value={form.phone}
                onChange={(e) => update('phone', e.target.value)}
              />
            </div>
            <div>
              <Label>Date of birth</Label>
              <Input
                type="date"
                value={form.dateOfBirth}
                onChange={(e) => update('dateOfBirth', e.target.value)}
              />
            </div>
            <div>
              <Label>Date of joining</Label>
              <Input
                type="date"
                value={form.dateOfJoining}
                onChange={(e) => update('dateOfJoining', e.target.value)}
                required
              />
            </div>
            <div>
              <Label>Employment type</Label>
              <Select
                value={form.employmentType}
                onValueChange={(v) => update('employmentType', v)}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[
                    ['FULL_TIME', 'Full time'],
                    ['PART_TIME', 'Part time'],
                    ['CONTRACT', 'Contract'],
                    ['INTERN', 'Intern'],
                  ].map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Gender</Label>
              <Input
                value={form.gender}
                onChange={(e) => update('gender', e.target.value)}
              />
            </div>
            <div>
              <Label>Department</Label>
              <Select
                value={form.departmentId || 'none'}
                onValueChange={(v) => update('departmentId', v === 'none' ? '' : v)}
              >
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No department</SelectItem>
                  {departments?.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Designation</Label>
              <Select
                value={form.designationId || 'none'}
                onValueChange={(v) => update('designationId', v === 'none' ? '' : v)}
                disabled={!selectedDepartment}
              >
                <SelectTrigger><SelectValue placeholder="Select designation" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No designation</SelectItem>
                  {selectedDepartment?.designations?.map((d: any) => (
                    <SelectItem key={d.id} value={d.id}>{d.title}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Reporting manager</Label>
              <Select
                value={form.managerId || 'none'}
                onValueChange={(v) => update('managerId', v === 'none' ? '' : v)}
              >
                <SelectTrigger><SelectValue placeholder="No manager" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No manager</SelectItem>
                  {managers?.data?.filter((e: any) => e.employmentStatus !== 'EXITED').map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName} · {e.employeeCode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Skip-level manager</Label>
              <Select
                value={form.skipLevelManagerId || 'none'}
                onValueChange={(v) => update('skipLevelManagerId', v === 'none' ? '' : v)}
              >
                <SelectTrigger><SelectValue placeholder="Optional" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None</SelectItem>
                  {managers?.data?.filter((e: any) => e.employmentStatus !== 'EXITED').map((e: any) => (
                    <SelectItem key={e.id} value={e.id}>
                      {e.firstName} {e.lastName} · {e.employeeCode}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Location</Label>
              <Input
                value={form.location}
                onChange={(e) => update('location', e.target.value)}
              />
            </div>
            <div>
              <Label>Monthly salary</Label>
              <Input
                type="number"
                min="0"
                value={form.monthlySalary}
                onChange={(e) => update('monthlySalary', e.target.value)}
              />
            </div>
            <div>
              <Label>Salary currency</Label>
              <Input
                value={form.salaryCurrency}
                onChange={(e) => update('salaryCurrency', e.target.value.toUpperCase())}
              />
            </div>
            <div>
              <Label>System role</Label>
              <Select
                value={form.roleNames?.[0] ?? 'EMPLOYEE'}
                onValueChange={(v) => setForm((f) => ({ ...f, roleNames: [v] }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {roleOptions.map(([v, l]) => (
                    <SelectItem key={v} value={v}>{l}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="sm:col-span-2 rounded-md border p-3">
              <p className="mb-2 text-sm font-medium">Emergency contact</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  placeholder="Contact number / name"
                  value={form.emergencyContact}
                  onChange={(e) => update('emergencyContact', e.target.value)}
                />
                <Input
                  placeholder="Emergency address"
                  value={form.emergencyAddress}
                  onChange={(e) => update('emergencyAddress', e.target.value)}
                />
              </div>
            </div>

            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={createEmployee.isPending}>
                {createEmployee.isPending ? 'Creating...' : 'Create employee'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={!!actionType}
        onOpenChange={(value) => !value && closeAction()}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {actionType === 'delete'
                ? 'Delete employee?'
                : actionType === 'deactivate'
                  ? 'Deactivate employee?'
                  : 'Reactivate employee?'}
            </DialogTitle>
            <DialogDescription>
              {actionType === 'delete'
                ? 'Permanent deletion is allowed only when the employee has no related HRMS history. Otherwise, deactivate the employee instead.'
                : actionType === 'deactivate'
                  ? 'The employee will become inactive and the account will be disabled. Existing HRMS history is retained.'
                  : 'The employee will become active again and the account will be enabled.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={closeAction}>Cancel</Button>
            <Button
              variant={actionType === 'delete' ? 'destructive' : 'default'}
              disabled={
                deactivate.isPending ||
                reactivate.isPending ||
                remove.isPending
              }
              onClick={doAction}
            >
              {actionType === 'delete'
                ? remove.isPending ? 'Deleting...' : 'Delete employee'
                : actionType === 'deactivate'
                  ? deactivate.isPending ? 'Deactivating...' : 'Deactivate'
                  : reactivate.isPending ? 'Reactivating...' : 'Reactivate'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

export default function EmployeesPage() {
  return (
    <Suspense fallback={<div>Loading employees...</div>}>
      <EmployeesContent />
    </Suspense>
  );
}
