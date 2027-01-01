import { expect, test } from "vitest"; import { readFees } from "@/client/paste";
test("reads a fee list from a spreadsheet or a CSV file", () => {
  const tabs = readFees("Treatment\tClass\tFee\tMinutes\nCrown\tMajor\t$1,450.00\t60\nD1110\tCleaning\tPreventive\t110"); expect(tabs.problems).toEqual([]); expect(tabs.list).toMatchObject([{ name: "Crown", cls: "C", fee: 145000, minutes: 60, second: 30 }, { name: "Cleaning", code: "D1110", cls: "A", fee: 11000, minutes: 60, second: 0 }]);
  expect(readFees('"Filling, one surface",Basic,"1,210.50",45').list).toMatchObject([{ name: "Filling, one surface", cls: "B", fee: 121050, minutes: 45 }]);
});
test("says which lines it can't read, and never guesses a sum", () => {
  expect(readFees("Crown,Major,1,450").problems[0]).toContain("the comma in 1,450 is unclear"); expect(readFees("x\nCrown\t\t1450").problems[0]).toContain("write Preventive"); expect(readFees("a list\nCrown\tMajor\tfree").problems[0]).toContain("no fee"); expect(readFees("").list).toEqual([]);
});
