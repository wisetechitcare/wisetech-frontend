// @vitest-environment jsdom
import { configureStore } from "@reduxjs/toolkit";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import TaskDetailPage from "@/app/pages/employee/tasks/TaskDetailPage";

vi.mock("@services/tasks", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@services/tasks")>()),
  getTaskById: async () => ({
    data: { task: { id: "t1", taskName: "Site survey", taskScope: "GENERAL", progress: 40, assignees: [] }, canEdit: false },
  }),
  getTaskSubtasks: async () => ({
    tasks: [
      { id: "a", taskName: "Measure plot" },
      { id: "b", taskName: "Draw plan" },
    ],
  }),
  getTimesheetByTaskId: async () => ({ timesheets: [], summary: { totalHours: 0, totalEntries: 0 } }),
  getAllTasksStatus: async () => ({ taskStatuses: [] }),
  getAllPersetTasks: async () => ({ presetTaskStatuses: [] }),
}));

const drawPage = () =>
  render(
    <Provider store={configureStore({ reducer: { employee: () => ({ currentEmployee: { id: "me" } }) } })}>
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <MemoryRouter initialEntries={["/tasks/t1"]}>
          <Routes>
            <Route path="/tasks/:taskId" element={<TaskDetailPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    </Provider>,
  );

afterEach(cleanup);

describe("TaskDetailPage tabs", () => {
  it("opens on Overview, counts the subtasks and shows only the picked section", async () => {
    drawPage();

    expect((await screen.findByRole("tab", { name: "Overview" })).getAttribute("aria-selected")).toBe("true");
    expect(await screen.findByRole("tab", { name: /Subtasks\s*2/ })).toBeTruthy();
    expect(screen.getByText("Task Information")).toBeTruthy();

    fireEvent.click(screen.getByRole("tab", { name: "Activity" }));

    expect(screen.getByRole("tab", { name: "Activity" }).getAttribute("aria-selected")).toBe("true");
    expect(screen.getByText("Activity history is not available yet")).toBeTruthy();
    expect(screen.queryByText("Task Information")).toBeNull();
  });
});
