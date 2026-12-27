export type MealDay = { resident_id: string; breakfast: boolean; lunch: boolean; dinner: boolean };
export type GuestMeal = { resident_id: string; quantity: number };
export type AdvancePayment = { resident_id: string; amount: number };
export type ResidentSettlement = { residentId: string; personalMeals: number; guestMeals: number; totalMeals: number; foodCost: number; advancePaid: number; balance: number };
const roundMoney=(value:number)=>Math.round((value+Number.EPSILON)*100)/100;
export function calculateMealRate(foodBazarTotal:number,mealDays:MealDay[],guestMeals:GuestMeal[]){
 const personalMealCount=mealDays.reduce((sum,row)=>sum+Number(row.breakfast)+Number(row.lunch)+Number(row.dinner),0);
 const guestMealCount=guestMeals.reduce((sum,row)=>sum+Math.max(0,Number(row.quantity)||0),0);
 const totalMeals=personalMealCount+guestMealCount;
 const eligibleFoodCost=Math.max(0,Number(foodBazarTotal)||0);
 return {eligibleFoodCost,personalMealCount,guestMealCount,totalMeals,mealRate:totalMeals?roundMoney(eligibleFoodCost/totalMeals):0};
}
export function calculateResidentSettlements(residentIds:string[],mealDays:MealDay[],guestMeals:GuestMeal[],advances:AdvancePayment[],mealRate:number):ResidentSettlement[]{
 return residentIds.map(residentId=>{
  const personalMeals=mealDays.filter(x=>x.resident_id===residentId).reduce((s,x)=>s+Number(x.breakfast)+Number(x.lunch)+Number(x.dinner),0);
  const guestCount=guestMeals.filter(x=>x.resident_id===residentId).reduce((s,x)=>s+Math.max(0,Number(x.quantity)||0),0);
  const advancePaid=roundMoney(advances.filter(x=>x.resident_id===residentId).reduce((s,x)=>s+Math.max(0,Number(x.amount)||0),0));
  const foodCost=roundMoney((personalMeals+guestCount)*mealRate);
  return {residentId,personalMeals,guestMeals:guestCount,totalMeals:personalMeals+guestCount,foodCost,advancePaid,balance:roundMoney(foodCost-advancePaid)};
 });
}
