export type StatementMeal = {
  meal_date: string;
  breakfast?: boolean | null;
  lunch?: boolean | null;
  dinner?: boolean | null;
};

export type StatementGuestMeal = {
  meal_date: string;
  meal_type?: string | null;
  quantity?: number | string | null;
  guest_label?: string | null;
  notes?: string | null;
};

export type StatementAdvance = {
  payment_date: string;
  amount: number | string;
  payment_method?: string | null;
  reference?: string | null;
};

export type ResidentStatementInput = {
  hostelName: string;
  residentName: string;
  residentId: string;
  month: string;
  mealRate: number;
  meals: StatementMeal[];
  guests: StatementGuestMeal[];
  advances: StatementAdvance[];
};

const escapeHtml = (value: unknown) => String(value ?? '')
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const money = (value: number) => new Intl.NumberFormat('en-BD', {
  style: 'currency', currency: 'BDT', minimumFractionDigits: 2, maximumFractionDigits: 2,
}).format(Number.isFinite(value) ? value : 0);

const readableDate = (date: string) => new Date(`${date}T12:00:00`).toLocaleDateString('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric',
});

const monthLabel = (month: string) => {
  const [year, monthNumber] = month.split('-').map(Number);
  return new Date(year, monthNumber - 1, 1).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
};

/** Opens a clean, resident-specific print view. The browser's Save as PDF destination creates the PDF file. */
export function openResidentMealStatement(input: ResidentStatementInput): boolean {
  const popup = window.open('', '_blank');
  if (!popup) return false;

  const [year, monthNumber] = input.month.split('-').map(Number);
  const dayCount = new Date(year, monthNumber, 0).getDate();
  const mealByDate = new Map(input.meals.map(meal => [meal.meal_date, meal]));
  const guestsByDate = new Map<string, StatementGuestMeal[]>();
  for (const guest of input.guests) {
    const list = guestsByDate.get(guest.meal_date) || [];
    list.push(guest);
    guestsByDate.set(guest.meal_date, list);
  }

  const guestCount = (items: StatementGuestMeal[]) => items.reduce((sum, item) => sum + Math.max(0, Number(item.quantity) || 0), 0);
  const personalMealCount = input.meals.reduce((sum, meal) => sum + Number(Boolean(meal.breakfast)) + Number(Boolean(meal.lunch)) + Number(Boolean(meal.dinner)), 0);
  const totalGuestMeals = input.guests.reduce((sum, guest) => sum + Math.max(0, Number(guest.quantity) || 0), 0);
  const totalMeals = personalMealCount + totalGuestMeals;
  const totalAdvance = input.advances.reduce((sum, advance) => sum + Math.max(0, Number(advance.amount) || 0), 0);
  const foodCost = totalMeals * input.mealRate;
  const balance = foodCost - totalAdvance;

  const dailyRows = Array.from({ length: dayCount }, (_, index) => {
    const date = `${input.month}-${String(index + 1).padStart(2, '0')}`;
    const meal = mealByDate.get(date);
    const dayGuests = guestsByDate.get(date) || [];
    const personal = Number(Boolean(meal?.breakfast)) + Number(Boolean(meal?.lunch)) + Number(Boolean(meal?.dinner));
    const guests = guestCount(dayGuests);
    const details = dayGuests.length
      ? dayGuests.map(guest => {
          const type = escapeHtml((guest.meal_type || 'other').replaceAll('_', ' '));
          const qty = Math.max(0, Number(guest.quantity) || 0);
          const label = guest.guest_label ? ` — ${escapeHtml(guest.guest_label)}` : '';
          const notes = guest.notes ? ` <span class="subnote">(${escapeHtml(guest.notes)})</span>` : '';
          return `${type} × ${qty}${label}${notes}`;
        }).join('<br>')
      : '—';
    return `<tr>
      <td>${readableDate(date)}</td>
      <td>${meal ? (meal.breakfast ? 'Yes' : '—') : 'No record'}</td>
      <td>${meal ? (meal.lunch ? 'Yes' : '—') : 'No record'}</td>
      <td>${meal ? (meal.dinner ? 'Yes' : '—') : 'No record'}</td>
      <td class="number">${personal}</td>
      <td>${details}</td>
      <td class="number">${guests}</td>
      <td class="number strong">${personal + guests}</td>
      <td class="number">${money((personal + guests) * input.mealRate)}</td>
    </tr>`;
  }).join('');

  const advanceRows = input.advances.length
    ? [...input.advances].sort((a, b) => a.payment_date.localeCompare(b.payment_date)).map(advance => `<tr>
        <td>${readableDate(advance.payment_date)}</td>
        <td>${escapeHtml(advance.payment_method || '—')}</td>
        <td>${escapeHtml(advance.reference || '—')}</td>
        <td class="number">${money(Number(advance.amount) || 0)}</td>
      </tr>`).join('')
    : '<tr><td colspan="4" class="empty">No advance payments recorded for this month.</td></tr>';

  const safeResident = escapeHtml(input.residentName);
  const safeHostel = escapeHtml(input.hostelName || 'HMS Pro');
  const safeMonth = escapeHtml(monthLabel(input.month));
  const filename = `HMS-Pro-Meal-Statement-${input.residentName.replace(/[^a-z0-9-_]+/gi, '-').replace(/^-|-$/g, '')}-${input.month}`;
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(filename)}</title>
<style>
@page{size:A4 landscape;margin:12mm}*{box-sizing:border-box}body{font-family:Manrope,'Noto Sans Bengali',Arial,sans-serif;color:#172b2b;margin:0;font-size:10px;line-height:1.45;background:#fff}.toolbar{display:flex;justify-content:flex-end;gap:8px;margin:0 auto 14px;max-width:1200px}.toolbar button{border:0;border-radius:7px;background:#167a68;color:#fff;padding:9px 14px;font:600 12px Manrope,Arial,sans-serif;cursor:pointer}.sheet{max-width:1200px;margin:0 auto}.brand{color:#167a68;text-transform:uppercase;letter-spacing:1.5px;font-weight:800;font-size:9px}.head{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #dcebe7;padding-bottom:12px;margin-bottom:14px}.head h1{font-size:22px;line-height:1.2;margin:4px 0;color:#123b37}.head p{margin:3px 0;color:#657977}.meta{text-align:right;color:#657977}.meta strong{display:block;color:#123b37;font-size:12px}.identity{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:10px;margin:12px 0}.identity>div,.metric{border:1px solid #dcebe7;background:#f6faf8;border-radius:7px;padding:9px}.identity span,.metric span{display:block;color:#657977;font-size:8px;text-transform:uppercase;letter-spacing:.6px}.identity strong,.metric strong{display:block;color:#123b37;font-size:12px;margin-top:3px}.metrics{display:grid;grid-template-columns:repeat(5,1fr);gap:8px;margin:12px 0 18px}.metric strong{font-size:15px}.section-title{font-size:12px;color:#123b37;margin:18px 0 7px}.note{color:#657977;font-size:9px;margin:0 0 8px}table{width:100%;border-collapse:collapse;table-layout:fixed;font-size:8.5px}thead{display:table-header-group}th{background:#eaf4f0;color:#245c53;text-align:left;font-size:8px;text-transform:uppercase;letter-spacing:.35px}th,td{border:1px solid #dce7e3;padding:5px 6px;vertical-align:top;overflow-wrap:anywhere}tbody tr:nth-child(even){background:#fbfdfc}.number{text-align:center;white-space:nowrap}.strong{font-weight:800;color:#123b37}.subnote{color:#71817e;font-size:8px}.footer{margin-top:16px;padding-top:8px;border-top:1px solid #dcebe7;color:#71817e;font-size:8px;display:flex;justify-content:space-between}.empty{text-align:center;color:#71817e;padding:12px}.balance-due{color:#b54708}.balance-clear{color:#167a68}@media print{.toolbar{display:none!important}.sheet{max-width:none}body{print-color-adjust:exact;-webkit-print-color-adjust:exact}}
</style></head><body>
<div class="toolbar"><button onclick="window.print()">Print / Save PDF</button></div>
<main class="sheet">
  <header class="head"><div><div class="brand">${safeHostel} · HMS Pro</div><h1>Resident Meal Statement</h1><p>Personal daily attendance and guest meal breakdown</p></div><div class="meta"><strong>${safeMonth}</strong><span>Generated ${readableDate(new Date().toISOString().slice(0,10))}</span></div></header>
  <section class="identity"><div><span>Resident name</span><strong>${safeResident}</strong></div><div><span>Resident ID</span><strong>${escapeHtml(input.residentId)}</strong></div><div><span>Statement period</span><strong>${safeMonth}</strong></div></section>
  <section class="metrics">
    <div class="metric"><span>Personal meals</span><strong>${personalMealCount}</strong></div>
    <div class="metric"><span>Guest meals</span><strong>${totalGuestMeals}</strong></div>
    <div class="metric"><span>Meal rate</span><strong>${money(input.mealRate)}</strong></div>
    <div class="metric"><span>Total food cost</span><strong>${money(foodCost)}</strong></div>
    <div class="metric"><span>Balance after advance</span><strong class="${balance > 0 ? 'balance-due' : 'balance-clear'}">${money(balance)}</strong></div>
  </section>
  <h2 class="section-title">Daily meal record</h2>
  <p class="note">Each date in the selected month is listed. “No record” means no personal meal entry was saved for that date. Guest meals are counted separately and included in the total meal charge.</p>
  <table><thead><tr><th style="width:10%">Date</th><th style="width:7%">Breakfast</th><th style="width:7%">Lunch</th><th style="width:7%">Dinner</th><th style="width:7%">Personal meals</th><th style="width:27%">Guest meal details</th><th style="width:7%">Guest count</th><th style="width:7%">Total meals</th><th style="width:12%">Daily charge</th></tr></thead><tbody>${dailyRows}</tbody><tfoot><tr><th colspan="4">Month total</th><th class="number">${personalMealCount}</th><th>Guest meals: ${totalGuestMeals}</th><th class="number">${totalGuestMeals}</th><th class="number">${totalMeals}</th><th class="number">${money(foodCost)}</th></tr></tfoot></table>
  <h2 class="section-title">Advance payment history</h2>
  <table><thead><tr><th style="width:25%">Payment date</th><th style="width:25%">Method</th><th>Reference</th><th style="width:20%">Amount</th></tr></thead><tbody>${advanceRows}</tbody></table>
  <section class="metrics" style="grid-template-columns:repeat(3,1fr);margin-top:14px">
    <div class="metric"><span>Total food cost</span><strong>${money(foodCost)}</strong></div>
    <div class="metric"><span>Advance paid</span><strong>${money(totalAdvance)}</strong></div>
    <div class="metric"><span>Remaining balance</span><strong class="${balance > 0 ? 'balance-due' : 'balance-clear'}">${money(balance)}</strong></div>
  </section>
  <footer class="footer"><span>Meal charge = (personal meals + guest meals) × meal rate. Living expenses are excluded.</span><span>Generated by HMS Pro</span></footer>
</main>
<script>window.addEventListener('load',function(){setTimeout(function(){window.focus();window.print();},250);});</script>
</body></html>`;

  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}
