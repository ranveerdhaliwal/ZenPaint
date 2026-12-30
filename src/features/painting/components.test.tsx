import { afterEach, expect, it, vi } from "vitest";
import { createRoot, type Root } from "react-dom/client";
import type { ReactNode } from "react";
import { page, userEvent } from "@vitest/browser/context";
import { BrushPicker } from "./BrushPicker";
import { Daily, Guide, Reference, Swatches, Palettes } from "./Daily";
import { studyFor, localDay } from "./studies";
import { initialTool } from "./materials";
import { ToolButton } from "./ToolButton";
import { fresh } from "./library";
import { Panel, NewSheet, ExportPanel } from "./Panels";
import { Studio } from "./Studio";
import "../../styles.css";
const tool = initialTool("gouache");
const current = studyFor(localDay());
let root: Root, host: HTMLDivElement;
function render(component: ReactNode) {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  root.render(component);
}
const button = (name: string) =>
  page.getByRole("button", { name, exact: true });
const click = (name: string) => button(name).click();
afterEach(() => {
  root.unmount();
  host.remove();
});

it("preserves work on a draft while searching for a base and picking a different tip", async () => {
  const choose = vi.fn(),
    update = vi.fn();
  render(
    <BrushPicker
      tool={tool}
      choose={choose}
      update={update}
      collection={{ stars: [], custom: [] }}
      close={vi.fn()}
    />,
  );
  await page.getByLabelText("Search brushes").fill("Split load");
  await click("Favorite Split load");
  expect(update.mock.calls[0]![0].stars).toContain("twoTone");
  await click("Create brush");
  const select = page.getByLabelText("Base brush");
  await select.selectOptions("twoTone");
  await click("Stroke");
  expect(page.getByLabelText("Spacing").element()).toBeTruthy();
  await page.getByLabelText("Brush name").fill("  Linen  ");
  await click("From scratch");
  await click("Chisel");
  const pad = page.getByLabelText("Test brush");
  await pad.click();
  await click("Stroke");
  await page.getByLabelText("Scatter").click();
  await click("Reset preview");
  await click("Paint");
  await select.selectOptions("scratch");
  expect(choose).not.toHaveBeenCalled();
  await select.selectOptions("blank-tip");
  await click("Create brush");
  expect(choose).toHaveBeenCalledWith(
    "gouache",
    expect.objectContaining({
      name: "Linen",
      tool: expect.objectContaining({ tip: "Chisel", squash: 25 }),
    }),
  );
}, 12000);
it("keeps a base change local when navigating back", async () => {
  const choose = vi.fn();
  render(
    <BrushPicker
      tool={tool}
      choose={choose}
      update={vi.fn()}
      collection={{ stars: [], custom: [] }}
      close={vi.fn()}
    />,
  );
  await click("Create brush");
  await click("From scratch");
  await click("Reset tip");
  await click("Back to brushes");
  await click("Paint");
  expect(choose).not.toHaveBeenCalled();
  await click("Ink");
  expect(choose).toHaveBeenCalledWith("ink", undefined);
});
it("previews archive entries and starts a new study only on request", async () => {
  const start = vi.fn();
  render(<Daily start={start} />);
  await click("Earlier painting");
  await click("Later painting");
  await click("Daily archive");
  await click("Today");
  expect(start).not.toHaveBeenCalled();
  await click("Paint along");
  const { info } = start.mock.calls[0]![0];
  expect(info.daily).toMatchObject({
    guided: true,
    step: 0,
    reference: true,
    id: current.id,
  });
  expect(info.tool.palette).toBe(String(current.id));
  await click("Free paint");
  expect(start.mock.calls[1]![0].info.daily.guided).toBe(false);
});
it("toggles the guide independently of the reference", async () => {
  const toggle = vi.fn(),
    change = vi.fn(),
    expand = vi.fn(),
    hide = vi.fn();
  render(
    <>
      <Guide
        study={current}
        step={1}
        reference
        change={change}
        expand={expand}
        hide={hide}
        toggle={toggle}
      />
      <Reference study={current} />
    </>,
  );
  await click("Enlarge reference");
  await click("Hide reference");
  await click("Next step");
  await click("Previous step");
  await click("Hide guide");
  expect(toggle).toHaveBeenCalledOnce();
  expect(expand).toHaveBeenCalledOnce();
  expect(hide).toHaveBeenCalledOnce();
  expect(change.mock.calls).toEqual([[2], [0]]);
});
it("applies palette colors and exits blend mode", async () => {
  const change = vi.fn(),
    pick = vi.fn();
  render(
    <>
      <Swatches
        tool={{ ...tool, blend: true }}
        change={change}
        open={vi.fn()}
      />
      <Palettes tool={tool} pick={pick} />
    </>,
  );
  await click("Coast");
  await click("Color #3e7472");
  expect(pick).toHaveBeenCalledWith("Coast", "#122738");
  expect(change).toHaveBeenCalledWith({
    color: "#3e7472",
    erase: false,
    blend: false,
  });
});
it("reveals contextual help for keyboard users and dismisses with Escape", async () => {
  render(
    <ToolButton aria-label="Paint" hint="Use color" shortcut="B">
      Paint
    </ToolButton>,
  );
  await expect.element(button("Paint")).toBeVisible();
  await userEvent.tab();
  await expect
    .element(page.getByRole("tooltip"))
    .toHaveTextContent("Use color");
  await userEvent.keyboard("{Escape}");
  await expect.element(page.getByRole("tooltip")).not.toBeInTheDocument();
});
it("swaps dimensions and saves a named new canvas", async () => {
  const start = vi.fn();
  render(
    <Panel title="New sheet" close={vi.fn()}>
      <NewSheet
        tool={tool}
        start={start}
        info={fresh(300, 400, "Old", tool, false)}
      />
    </Panel>,
  );
  await click("Portrait");
  await click("Swap dimensions");
  await click("Charcoal");
  await page.getByLabelText("Painting name").fill("Night");
  await click("Create canvas");
  expect(start.mock.calls[0]![0].info).toMatchObject({
    width: 1512,
    height: 1080,
    dark: true,
    name: "Night",
  });
});
it("shows an export failure and permits retry", async () => {
  const save = vi
    .fn()
    .mockRejectedValueOnce(Error())
    .mockResolvedValue(undefined);
  render(<ExportPanel info={fresh(40, 80, "Art", tool, false)} save={save} />);
  await click("Export PNG");
  await expect.element(page.getByRole("alert")).toBeVisible();
  await click("Export JPEG");
  expect(save).toHaveBeenCalledWith("jpeg");
  await expect.element(page.getByRole("alert")).not.toBeInTheDocument();
});
it("mounts the studio and routes shortcuts, tool selection and dialogs", async () => {
  render(<Studio />);
  await expect.element(button("Brush")).toBeVisible();
  await click("Next brush");
  await click("Previous brush");
  await click("Eraser");
  await click("Blend");
  await click("Brush");
  await page.getByLabelText("Gouache painting").click();
  await click("Undo");
  await click("Redo");
  await userEvent.keyboard("{Control>}z{/Control}");
  await page.getByLabelText("Brush size").click();
  await userEvent.keyboard("m");
  await expect.element(button("Blend")).toHaveAttribute("aria-pressed", "true");
  await userEvent.keyboard("b");
  await click("Hide tools");
  await click("Show tools");
  await click("Favorite brushes");
  await click("Star Gouache");
  await click("Gouache");
  await click("Palettes");
  await click("Dusk");
  await click("Daily painting");
  await click("Paint along");
  await click("Next step");
  await click("Hide reference");
  await click("Show reference");
  await click("Hide guide");
  await click("Show guide");
  await click("Gallery");
  await click("Backups");
  await expect.element(button("Export gallery")).toBeVisible();
  await click("Backups");
  await click("Rename Study · " + current.title);
  await page.getByLabelText("Painting name").fill("Autumn");
  await click("Save name");
  await click("Gallery");
  await click("Duplicate Autumn");
  await click("Gallery");
  await click("Open Autumn");
  await click("Gallery");
  await click("Delete Autumn copy");
  await click("Cancel");
  await click("Delete Autumn copy");
  await click("Delete");
  await expect.element(button("Open Autumn copy")).not.toBeInTheDocument();
  await click("Close");
  await click("Export");
  const link = vi
    .spyOn(HTMLAnchorElement.prototype, "click")
    .mockImplementation(() => {});
  await click("Export PNG");
  await vi.waitFor(() => expect(link).toHaveBeenCalledOnce());
  link.mockRestore();
  await click("New sheet");
  await click("Square");
  await click("Create canvas");
  await expect.element(button("Gallery")).toBeEnabled();
}, 30000);
