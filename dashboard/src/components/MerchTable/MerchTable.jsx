"use client";

import React, { useMemo, useState } from "react";
import { Table, Space, Button, Popconfirm, message, Switch, Tag, Input } from "antd";
import { DeleteOutlined } from "@ant-design/icons";
import { useRouter } from "next/navigation";

import {
  updateUserIsActive,
  deleteUser,
} from "@/app/actions/user/user.actions";
import MerchantProfileDialog from "./MerchantProfileDialog";
import Link from "next/link";

export default function MerchTable({ initial = [] }) {
  const [open, setOpen] = useState(false);
  const [selectedProfile, setSelectedProfile] = useState(null);
  const [users, setUsers] = useState(initial);
  const [search, setSearch] = useState("");
  const [loadingIds, setLoadingIds] = useState([]);
  const router = useRouter();

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return users;
    return users.filter((u) => {
      const phone = u.phone || u.merchantProfile?.contactPhone || "";
      return (
        (u.name || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        phone.toLowerCase().includes(q)
      );
    });
  }, [users, search]);

  const setLoadingFor = (id, val) => {
    setLoadingIds((prev) =>
      val ? [...prev, id] : prev.filter((x) => x !== id)
    );
  };

  const handleStatusChange = async (userId, isActive) => {
    setLoadingFor(userId, true);
    try {
      const res = await updateUserIsActive(null, { userId, isActive });

      if (!res?.success) {
        message.error(res?.msg || "Failed to update account status");
        return;
      }

      message.success(
        `Account ${isActive ? "activated" : "deactivated"} successfully`
      );

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, isActive } : u))
      );

      router.refresh();
    } catch (err) {
      console.error("updateUserIsActive client error:", err);
      message.error("Something went wrong");
    } finally {
      setLoadingFor(userId, false);
    }
  };

  const handleDelete = async (userId) => {
    setLoadingFor(userId, true);
    try {
      const res = await deleteUser(null, { userId });

      if (!res?.success) {
        message.error(res?.msg || "Failed to delete user");
        return;
      }

      message.success("User deleted");
      setUsers((prev) => prev.filter((u) => u.id !== userId));
      router.refresh();
    } catch (err) {
      console.error("deleteUser client error:", err);
      message.error("Something went wrong");
    } finally {
      setLoadingFor(userId, false);
    }
  };

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (name) => <div style={{ fontWeight: 600 }}>{name}</div>,
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
      render: (email) => <div style={{ fontSize: 13 }}>{email}</div>,
    },
    {
      title: "Role",
      dataIndex: "role",
      key: "role",
      render: (role) => <Tag>{role}</Tag>,
    },
    {
      title: "Applied At",
      dataIndex: "createdAt",
      key: "createdAt",
      render: (createdAt) => {
        const date = new Date(createdAt);
        return (
          <div>
            {date.toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </div>
        );
      },
    },
    {
      title: "Account Status",
      dataIndex: "isActive",
      key: "isActive",
      render: (isActive, record) => (
        <Switch
          checked={isActive}
          checkedChildren='Active'
          unCheckedChildren='Inactive'
          onChange={(val) => handleStatusChange(record.id, val)}
          loading={loadingIds.includes(record.id)}
        />
      ),
    },
    {
      title: "Actions",
      key: "actions",
      render: (_, record) => (
        <Space>
          <Link href={`/dashboard/merch/${record.id}`}>
            <Button
              type='primary'
              className='bg-[#f29456]! border-[#f29456]! hover:bg-[#f29456] hover:border-[#f29456]'
            >
              Details
            </Button>
          </Link>
          <Link href={`/dashboard/merch/${record.id}/stats`}>
            <Button
              type='primary'
              className='bg-[#f29456]! border-[#f29456]! hover:bg-[#f29456] hover:border-[#f29456]'
            >
              Stats
            </Button>
          </Link>

          <Popconfirm
            title='Delete this user?'
            okText='Yes'
            cancelText='No'
            onConfirm={() => handleDelete(record.id)}
            disabled={loadingIds.includes(record.id)}
          >
            <Button
              danger
              icon={<DeleteOutlined />}
              loading={loadingIds.includes(record.id)}
            >
              Delete
            </Button>
          </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <>
      <div style={{ marginBottom: 12 }}>
        <Input.Search
          placeholder='Search by name, email or phone...'
          allowClear
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          onSearch={setSearch}
          style={{ maxWidth: 420 }}
          className='custom-search'
        />
      </div>
      <Table
        rowKey='id'
        dataSource={filteredUsers}
        columns={columns}
        pagination={{ pageSize: 10 }}
      />
    </>
  );
}
