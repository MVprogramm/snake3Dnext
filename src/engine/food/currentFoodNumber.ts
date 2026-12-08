/**
 * @module currentFoodNumber Учёт съеденной еды в текущем запуске уровня
 *    @var currentFoodNumber Номер текущей еды
 *    @function setCurrentFoodNumber Задает номер текущей еды
 *    @function getCurrentFoodNumber Возвращает число съеденных яблок
 *    @function howMuchIsLeftToEat Вычисляет, сколько ещё еды осталось съесть
 */
import { getProtocol } from "../protocol/protocol";
import { getAmountOfFood } from "./amountOfFoodPerLevel";
/**
 * @var число съеденных яблок текущего запуска уровня
 */
let currentFoodNumber = 0;
/**
 * Пересчитывает число съеденных яблок текущего запуска уровня
 * @param currentLevel - текущий уровень игры
 * @description Считаем полученную еду только после последнего запуска уровня.
 * Название getter сохранено для совместимости: значение — число съеденных яблок.
 */
export function setCurrentFoodNumber(currentLevel: number): void {
  const currentLevelStart = getProtocol().findLastIndex(
    (notice) => notice.name === "start level" && notice.value === currentLevel
  );
  currentFoodNumber = currentLevelStart < 0 ? 0 : getProtocol()
    .slice(currentLevelStart)
    .filter((notice) => notice.name === "food eaten").length;
}
/**
 * Возвращает число съеденных яблок текущего запуска уровня
 * @returns currentFoodNumber
 */
export function getCurrentFoodNumber(): number {
  return currentFoodNumber;
}
/**
 * Вычисляет, сколько осталось съесть еды на текущем уровне
 * @returns howMuchIsLeftToEat
 */
export function howMuchIsLeftToEat(): number {
  const howMuchIsLeftToEat = Math.max(0, getAmountOfFood() - getCurrentFoodNumber());

  return howMuchIsLeftToEat;
}
