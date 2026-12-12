export function mountTableSort(table) {
  const headers = table.querySelectorAll("th[data-sort]");
  const body = table.tBodies[0];
  const order = new Intl.Collator("en", { numeric: true });
  for (const header of headers) {
    header.querySelector("button").addEventListener("click", () => {
      const ascending = header.getAttribute("aria-sort") !== "ascending";
      const value = (row) => row.cells[header.cellIndex].textContent;
      const rows = [...body.rows].sort((a, b) => order.compare(value(a), value(b)) * (ascending ? 1 : -1));
      for (const other of headers) {
        if (other !== header) other.removeAttribute("aria-sort");
      }
      header.setAttribute("aria-sort", ascending ? "ascending" : "descending");
      body.append(...rows);
    });
  }
}
