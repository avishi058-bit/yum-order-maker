/* The tractor game. The tractor is traced from the logo (96 x 72 units).
   Tap to jump, hold to jump higher: collect burgers, clear cows, pits and hay. */
window.FieldGame = A => {
  const { g, S, clamp, calm } = A;
  const ROLL = .35;
  const WHITE = new Path2D('M50.6 68.0C45.1 67.8 44.6 67.7 44.8 67.0C45.1 66.1 43.4 63.5 42.4 63.3C42.2 63.2 40.7 63.2 39.0 63.2C35.7 63.1 34.7 63.0 34.0 62.6C33.6 62.4 33.7 62.3 34.2 62.1C34.9 61.9 35.1 61.7 35.3 61.2C35.7 60.4 35.3 59.9 34.1 59.4C33.3 59.0 33.3 58.9 33.4 57.8C33.4 56.8 33.3 56.5 32.8 55.8C32.1 55.1 32.0 54.7 32.3 53.8C32.7 52.7 32.5 52.2 31.3 52.0C30.6 51.9 30.4 51.9 29.4 52.4C28.5 52.8 28.5 52.7 27.6 51.0C27.2 50.1 26.7 49.3 26.6 49.0C26.4 48.5 25.8 47.9 25.5 47.9C25.2 47.9 25.0 48.1 24.4 48.8C24.2 49.1 23.8 49.5 23.5 49.7C23.2 49.9 22.8 50.2 22.5 50.4C22.3 50.5 21.9 50.9 21.5 51.0C18.6 52.8 17.4 54.0 17.9 54.7C18.3 55.1 20.6 54.4 21.8 53.5C22.1 53.3 22.4 53.1 22.4 53.1C22.6 53.1 23.6 52.1 23.9 51.6C24.4 50.8 25.4 50.7 25.9 51.5C26.1 51.9 27.1 53.2 27.7 53.8C28.5 54.6 28.4 56.3 27.5 57.1C26.5 58.0 26.2 58.6 26.0 60.2C25.9 61.2 25.7 61.6 25.3 62.1C24.9 62.4 24.9 62.7 25.2 63.2C25.9 64.2 25.6 64.4 22.6 64.5C21.3 64.6 20.1 64.6 19.9 64.6C19.2 64.7 10.8 64.4 8.4 64.1C6.8 64.0 6.5 63.9 6.4 63.3C6.2 62.7 6.1 62.6 5.4 62.3C4.4 62.0 4.2 61.7 4.2 60.6C4.2 59.5 4.0 59.0 3.4 58.5C3.2 58.4 2.9 58.1 2.6 57.8L2.2 57.4L2.2 48.3C2.2 39.2 2.2 39.1 2.4 39.0C2.9 38.7 3.5 37.0 3.3 36.1C3.3 35.5 3.4 35.2 4.1 34.7C6.0 33.6 6.2 32.1 4.7 31.3C3.8 30.8 3.6 30.5 4.0 29.8C4.3 29.1 7.1 26.3 7.9 25.9C8.2 25.7 8.6 25.4 8.8 25.2C10.1 24.3 13.3 23.0 15.0 22.9C16.1 22.8 16.6 22.6 16.9 22.0C17.1 21.6 17.1 21.6 17.1 16.6C17.1 10.8 17.1 11.1 16.1 10.2C14.9 9.1 15.7 7.9 18.2 7.1C18.7 6.9 19.3 6.7 19.6 6.5C20.2 6.2 20.7 6.1 22.1 5.9C22.5 5.8 23.5 5.7 24.3 5.5C26.1 5.2 27.5 5.2 28.8 5.6C29.4 5.7 30.5 5.9 31.4 6.0C32.9 6.1 34.4 6.3 35.0 6.5C35.5 6.7 38.2 7.1 39.0 7.2C40.1 7.2 42.6 7.7 44.1 8.0C44.7 8.2 46.3 8.5 47.7 8.6C50.1 9.0 52.6 9.6 53.3 10.0C53.6 10.2 53.7 10.7 53.5 10.9C52.9 11.2 52.6 12.4 52.7 13.3C52.8 13.8 52.8 14.9 52.7 16.3C52.6 19.4 52.8 19.8 54.7 19.9C57.2 20.1 57.1 20.2 57.1 13.7C57.1 8.3 57.1 8.2 56.6 7.0C56.0 5.5 56.6 4.1 58.1 3.6C60.0 3.1 61.4 5.0 60.5 7.2C60.3 7.8 60.3 7.8 60.2 13.2C60.1 20.3 59.9 19.8 62.9 19.7C67.5 19.6 69.7 19.8 71.5 20.5C72.2 20.8 72.5 20.8 73.8 20.9C75.4 21.0 75.8 21.1 76.8 21.6C77.1 21.8 77.9 22.0 78.4 22.2C82.2 23.1 82.8 24.7 82.0 30.9C81.8 32.0 81.7 33.5 81.6 34.4C81.5 35.9 81.4 37.1 81.2 38.9C81.0 40.4 81.2 40.8 82.2 41.2C82.9 41.4 83.0 41.5 82.6 42.1C82.1 42.8 82.1 43.6 82.5 43.8C82.7 43.8 83.1 43.7 83.6 43.5C85.6 42.8 86.6 43.0 87.8 44.3C88.6 45.2 88.7 45.3 88.5 46.0C88.3 46.4 88.5 46.5 89.1 46.7C89.4 46.8 89.6 46.9 89.9 47.4C90.1 47.7 90.5 48.2 90.7 48.5C91.3 49.5 91.5 50.2 91.3 51.1C91.2 51.4 91.2 51.7 91.4 52.6C91.9 55.5 91.7 56.9 90.6 57.8C90.2 58.2 90.2 58.2 90.1 59.1C90.0 60.1 90.0 60.1 89.2 61.2C88.7 62.1 88.3 62.5 87.4 63.3C87.1 63.6 87.0 63.8 86.8 64.4C86.6 65.2 86.4 65.3 85.3 65.5C83.6 65.9 77.0 66.0 74.1 65.7C70.8 65.4 70.9 65.4 71.4 65.0C71.7 64.8 71.9 64.3 71.9 63.8C71.9 63.7 71.6 63.3 71.0 62.7C68.9 60.5 67.8 57.6 67.8 54.4C67.8 52.5 67.5 52.2 65.9 52.2C64.4 52.1 63.8 53.1 64.1 55.3C64.3 57.1 64.1 58.8 63.5 60.0C63.2 60.5 63.0 61.2 62.9 61.4C62.7 62.3 61.7 64.1 61.1 64.7C60.3 65.6 60.1 66.4 60.5 67.1C60.8 67.5 60.7 67.6 59.9 67.9C59.4 68.0 53.0 68.1 50.6 68.0ZM57.2 61.9C57.4 61.9 57.8 61.6 58.0 61.3C58.9 60.4 59.3 60.2 60.0 60.2C61.1 60.2 61.6 59.7 61.6 58.7C61.6 57.2 60.7 57.0 59.9 58.2C59.2 59.3 58.8 59.7 57.7 60.3C56.3 61.2 56.2 61.3 56.1 61.6C56.0 62.1 56.5 62.2 57.2 61.9ZM50.4 61.3C52.2 60.3 53.6 57.2 53.3 55.0C53.3 54.6 53.2 54.0 53.2 53.7C53.2 50.6 50.7 47.4 48.7 48.0C47.1 48.4 45.7 50.3 45.2 52.6C44.5 56.4 45.5 59.8 48.0 61.1C49.2 61.8 49.6 61.8 50.4 61.3ZM18.1 60.9C20.4 60.2 22.2 59.1 22.0 58.3C21.8 57.8 21.1 57.9 18.8 58.8C18.0 59.1 17.2 59.4 17.2 59.4C16.7 59.4 15.4 60.3 15.4 60.7C15.4 61.1 16.8 61.2 18.1 60.9ZM78.2 59.6C79.3 59.2 79.7 59.0 80.0 58.4C80.2 58.2 80.5 57.7 80.7 57.4C81.3 56.5 81.5 55.8 81.4 54.6C81.4 54.1 81.4 53.4 81.4 53.1C81.3 50.9 81.1 50.1 80.6 50.1C80.2 50.1 80.3 51.9 80.7 52.9C80.9 53.4 80.8 53.8 80.3 55.0C79.6 56.8 79.4 57.0 77.2 57.4C75.7 57.8 74.7 57.4 74.2 56.3C73.8 55.5 73.4 55.2 73.0 55.5C72.8 55.7 72.8 56.8 73.1 57.2C74.5 59.7 76.0 60.4 78.2 59.6ZM86.7 58.3C87.4 57.8 88.4 57.6 89.1 57.7C90.0 57.7 90.0 57.6 90.0 56.2C89.9 54.2 89.5 54.2 88.0 56.2C87.8 56.5 87.4 56.9 87.1 57.1C86.8 57.3 86.5 57.7 86.4 57.9C86.2 58.1 86.1 58.3 86.0 58.4C85.5 58.8 86.0 58.7 86.7 58.3ZM49.8 57.1C49.3 57.0 49.2 56.9 49.0 56.3C48.5 55.3 48.4 55.3 47.9 55.7C47.4 56.4 47.1 55.9 47.3 54.8C47.4 54.1 47.6 54.0 48.0 54.2C48.3 54.3 48.4 54.2 48.9 53.5C49.7 52.0 50.8 52.1 51.7 53.6C52.4 54.8 51.9 56.9 50.7 57.2C50.3 57.3 50.4 57.3 49.8 57.1ZM11.0 56.9C12.7 56.4 14.8 52.1 14.2 50.6C14.1 50.4 13.9 50.1 13.7 50.0C13.1 49.7 12.5 49.0 12.1 48.3C11.7 47.4 11.4 47.2 10.5 47.1C9.6 47.0 9.0 47.1 8.2 47.6L7.6 47.9L7.1 47.4C5.8 46.0 4.9 47.3 5.4 49.7C5.5 50.3 5.7 51.3 5.8 51.9C5.9 52.7 6.1 53.3 6.2 53.6C7.4 55.8 8.0 56.5 9.0 56.9C9.5 57.0 10.5 57.0 11.0 56.9ZM25.2 56.2C25.8 55.6 25.6 54.2 25.0 53.7C24.2 53.3 23.9 54.3 24.4 55.7C24.6 56.4 24.9 56.5 25.2 56.2ZM40.9 55.9C41.2 55.6 41.5 53.8 41.4 53.1C41.2 51.9 40.1 51.9 39.8 53.1C39.6 53.7 39.5 53.6 38.6 52.8C37.8 52.1 37.4 51.9 37.1 52.3C36.7 52.6 36.9 53.6 37.4 54.1C37.5 54.2 37.8 54.5 37.9 54.8C38.6 55.8 40.2 56.4 40.9 55.9ZM58.1 55.6C58.8 55.2 59.5 54.4 60.0 53.7C60.5 53.0 60.9 53.0 62.0 53.6C62.5 53.8 62.8 53.7 62.8 53.4C62.8 53.1 62.4 52.0 62.1 51.4C61.9 51.0 61.7 50.5 61.6 50.2C61.4 49.6 61.4 49.6 61.0 49.6C60.6 49.7 60.2 50.2 59.9 50.9C59.7 51.6 58.9 52.7 57.9 53.8C57.1 54.8 57.0 55.0 57.0 55.4C57.0 56.0 57.4 56.1 58.1 55.6ZM87.1 53.1C87.3 52.8 87.8 52.4 88.0 52.2C88.2 51.9 88.7 51.5 89.1 51.3C89.9 50.9 90.0 50.6 89.8 50.1C89.6 49.7 89.1 49.1 88.8 48.9C88.2 48.7 88.1 48.8 87.2 50.2C86.9 50.6 86.5 51.2 86.3 51.5C85.2 53.2 85.7 54.2 87.1 53.1ZM57.5 49.5C57.6 49.4 57.8 49.1 57.9 48.8C58.5 47.0 59.2 46.6 60.2 47.2C60.7 47.4 61.1 47.9 61.3 48.6C61.5 49.2 61.6 49.3 62.1 49.0C62.9 48.5 62.3 47.0 60.9 46.0C60.6 45.7 60.2 45.3 59.9 45.0C59.4 44.3 59.1 44.2 58.7 44.4C58.4 44.7 57.9 45.3 57.7 45.9C57.6 46.2 57.3 46.9 57.0 47.5C56.3 48.7 56.2 49.4 56.5 49.6C56.7 49.9 57.2 49.8 57.5 49.5ZM78.0 48.5C78.2 48.3 78.4 48.2 78.8 48.1C79.4 48.0 79.5 47.9 79.9 47.1C80.8 45.2 80.4 44.7 78.1 44.7C75.3 44.7 70.8 44.6 70.2 44.4C68.8 44.1 66.1 44.1 65.5 44.4C63.9 45.2 63.6 46.3 64.9 47.2C65.8 47.9 65.6 47.9 71.0 47.9C76.1 48.0 76.1 48.0 76.8 48.5C77.4 48.9 77.6 48.9 78.0 48.5ZM34.2 48.1C35.2 47.9 35.6 47.4 35.3 46.4C35.2 46.0 35.2 44.9 35.1 43.1C35.0 40.5 35.0 40.5 34.8 40.2C34.2 39.7 32.5 39.7 32.3 40.3C32.2 40.4 32.2 42.1 32.3 44.0C32.3 48.0 32.3 47.9 33.1 48.1C33.6 48.2 33.6 48.2 34.2 48.1ZM19.5 47.9C19.6 47.8 19.9 47.7 20.1 47.5C20.3 47.3 20.6 47.1 20.8 47.0C21.6 46.6 23.5 44.8 23.9 44.2C24.4 43.1 25.4 43.2 26.1 44.4C26.5 45.0 27.1 45.6 27.8 46.2C27.9 46.3 28.1 46.6 28.3 46.7C28.8 47.5 29.0 46.6 28.5 45.6C28.3 45.3 28.1 44.7 28.0 44.4C27.9 43.7 27.1 42.3 26.2 41.2C26.0 41.0 25.7 40.6 25.5 40.4C24.9 39.7 24.4 39.8 23.5 40.8C23.0 41.5 21.4 43.3 20.3 44.6C19.9 45.0 19.4 45.6 19.3 46.0C19.1 46.4 18.8 46.8 18.7 47.0C18.1 47.7 18.6 48.2 19.5 47.9ZM38.6 47.6C39.1 47.4 39.1 47.4 39.1 45.0C39.3 42.1 39.4 40.3 39.5 39.7C39.8 38.8 39.8 38.7 39.1 38.0C38.1 37.0 36.8 37.1 37.6 38.2C38.1 38.8 38.0 39.3 37.4 40.0C36.7 40.7 36.5 41.4 36.4 43.2C36.4 43.9 36.4 44.7 36.3 45.0C36.2 45.4 36.1 46.0 36.0 46.3C35.7 47.6 37.1 48.3 38.6 47.6ZM85.3 47.7C85.5 47.5 85.8 47.2 86.0 46.9C86.3 46.5 86.6 46.2 86.9 46.0C87.7 45.5 87.8 45.3 87.2 44.6C86.8 44.1 85.8 44.0 85.4 44.5C84.1 46.0 84.1 48.5 85.3 47.7ZM55.7 45.4C55.8 45.3 56.0 44.9 56.1 44.6C56.3 44.1 56.5 43.7 56.9 43.3C57.5 42.6 57.5 42.5 56.2 41.9C54.4 41.1 51.6 40.9 51.3 41.6C51.2 41.8 51.5 41.9 52.5 41.9C54.0 41.9 54.2 42.1 54.2 43.8C54.2 45.2 54.4 45.7 55.1 45.7C55.4 45.7 55.5 45.6 55.7 45.4ZM7.3 44.4C8.3 43.8 8.3 43.7 8.0 42.9C7.6 42.1 7.5 41.9 7.1 41.9C5.9 41.9 5.2 43.8 6.0 44.6C6.3 44.9 6.5 44.9 7.3 44.4ZM11.6 44.5C12.5 44.1 14.3 41.9 14.3 41.3C14.3 40.3 13.3 39.5 13.2 40.4C12.9 41.8 12.2 42.4 10.9 42.1C10.2 41.8 10.0 41.9 9.2 43.1C8.8 43.8 8.8 44.0 9.1 44.4C9.5 44.8 10.9 44.9 11.6 44.5ZM44.9 43.2C46.1 42.3 46.5 41.4 45.8 41.0C44.6 40.3 43.5 41.2 43.6 42.7C43.7 43.6 44.1 43.7 44.9 43.2ZM71.6 43.1C71.9 42.8 71.9 42.6 71.6 42.0C71.4 41.4 71.4 41.3 71.6 39.9C71.6 39.5 71.6 39.4 71.3 38.9C70.9 38.3 70.9 37.7 71.4 37.0C71.8 36.5 71.8 36.5 71.3 35.9C70.5 35.0 70.4 34.6 71.0 33.7C71.4 32.9 71.4 32.6 70.9 31.9C70.6 31.5 70.5 31.3 70.5 30.9C70.5 30.5 70.6 30.4 70.9 30.0C71.4 29.4 71.4 29.4 70.9 28.4C70.2 27.2 70.8 26.5 72.3 26.4C74.1 26.3 74.8 27.1 74.2 28.4C73.8 29.2 73.8 29.4 74.1 30.0C74.4 30.6 74.4 31.0 74.0 31.9C73.8 32.4 73.8 32.7 73.8 33.1C74.0 35.0 74.0 35.2 73.8 35.8C73.6 36.5 73.6 36.5 73.7 37.2C73.9 37.9 73.9 38.0 73.8 38.6C73.6 39.2 73.6 39.6 73.7 40.7C73.8 41.4 73.8 41.5 73.6 42.0C73.4 42.6 73.4 42.6 73.5 42.8C73.9 43.2 74.8 43.1 75.1 42.7C75.2 42.5 75.3 40.4 75.2 38.6C75.2 38.0 75.2 37.7 75.4 37.3C75.6 36.6 75.6 36.4 75.4 35.8C75.2 35.0 75.3 34.4 75.6 33.7C75.9 33.0 76.0 32.6 75.7 32.2C75.4 31.5 75.4 31.3 75.7 30.5C75.9 29.6 76.0 29.4 75.8 28.8C75.0 26.8 77.9 26.0 78.9 27.9C79.2 28.4 79.2 28.5 78.7 29.1C78.2 29.7 78.2 30.0 78.3 31.2C78.4 31.6 78.4 31.7 78.1 32.1C77.7 32.7 77.7 33.1 78.0 33.8C78.4 34.5 78.4 34.6 77.9 35.6C77.5 36.5 77.5 36.5 77.7 37.5C77.9 38.4 77.9 38.4 77.7 39.2C77.6 39.7 77.6 40.1 77.6 40.7C77.7 41.4 77.7 41.5 77.4 42.0C77.0 42.6 77.0 42.6 77.3 43.0C78.0 43.6 79.1 43.1 79.0 42.2C78.9 39.9 79.0 37.7 79.2 37.2C79.6 36.5 79.6 36.4 79.2 35.5C78.7 34.7 78.7 34.5 79.0 34.2C79.6 33.3 79.6 33.2 79.6 32.8C79.6 32.5 79.5 32.1 79.4 31.9C79.3 31.5 79.3 31.5 79.5 31.0C79.9 30.4 79.9 29.6 79.6 28.9C79.2 28.3 79.6 27.6 80.6 27.0C81.9 26.3 81.3 25.6 79.2 25.0C78.8 24.9 78.1 24.7 77.7 24.5C77.3 24.4 76.5 24.2 76.0 24.2C75.5 24.1 74.9 23.9 74.7 23.8C74.5 23.7 74.0 23.5 73.6 23.4C72.8 23.3 72.3 23.0 72.0 22.6C71.5 21.9 69.1 21.3 66.3 21.2C65.4 21.2 63.4 21.1 62.0 21.0C58.0 20.8 47.7 20.9 47.2 21.1C46.9 21.3 47.0 21.6 47.3 21.7C47.4 21.7 48.1 21.8 48.8 21.9C49.4 22.0 50.2 22.0 50.5 22.1C50.9 22.2 52.8 22.2 54.9 22.2C59.4 22.2 60.0 22.3 63.9 23.0C66.3 23.5 66.4 23.5 66.9 23.9C68.0 24.6 68.8 24.8 69.3 24.4C69.6 24.2 69.9 24.2 69.9 24.4C69.9 24.4 69.8 24.6 69.6 24.6C69.4 24.7 69.3 24.9 69.2 25.0C69.0 25.7 69.4 32.7 69.8 34.1C70.0 34.7 70.0 35.0 69.9 35.6C69.9 36.1 69.9 36.6 70.0 37.2C70.1 37.8 70.2 38.6 70.1 40.2C70.1 42.6 70.1 42.9 70.6 43.2C71.0 43.3 71.3 43.3 71.6 43.1ZM20.0 40.9C20.7 40.6 22.4 39.0 22.9 38.2C23.6 37.2 24.7 37.3 25.7 38.5C26.7 39.6 28.2 40.4 28.4 39.9C28.6 39.3 27.0 36.8 25.8 35.9C25.5 35.6 25.0 35.3 24.9 35.2C23.2 33.9 22.6 33.9 21.9 35.0C21.8 35.3 21.2 35.9 20.6 36.6C20.0 37.2 19.4 37.9 19.3 38.1C19.2 38.3 18.9 38.8 18.7 39.1C18.1 39.9 18.0 40.7 18.5 41.2C18.7 41.4 19.2 41.3 20.0 40.9ZM8.3 40.1C8.4 40.0 8.8 39.8 9.1 39.5C9.3 39.2 9.8 38.9 10.1 38.8C10.8 38.5 10.8 38.5 10.9 39.3C11.0 40.2 11.2 40.3 12.1 40.0C12.4 39.9 12.8 39.8 12.9 39.8C13.3 39.8 13.1 38.7 12.7 38.3C12.6 38.2 12.2 38.2 11.8 38.2C11.1 38.1 11.1 38.1 10.9 37.8C10.4 36.9 9.6 36.9 8.5 37.8C7.0 38.9 6.9 40.6 8.3 40.1ZM45.3 39.2C45.6 38.8 45.5 38.4 45.0 38.0C44.5 37.5 44.5 37.5 43.0 37.5C41.7 37.5 41.5 37.6 41.5 37.7C41.5 38.0 42.5 38.7 43.3 38.9C43.7 39.1 44.1 39.2 44.2 39.3C44.5 39.5 45.1 39.4 45.3 39.2ZM57.2 38.3C57.7 37.6 57.4 35.7 56.7 34.7C56.0 33.8 53.9 33.6 51.8 34.3C51.5 34.4 51.0 34.5 50.8 34.5C50.5 34.5 50.3 34.5 50.3 34.6C50.3 34.7 50.7 34.8 50.9 34.8C51.0 34.7 51.5 34.9 52.2 35.2C52.8 35.5 53.5 35.8 53.7 35.9C54.1 36.1 54.6 36.6 55.0 37.3C55.7 38.5 56.7 38.9 57.2 38.3ZM63.8 37.2C64.1 34.1 64.0 32.7 63.6 31.5C63.5 31.3 63.3 30.8 63.1 30.3C62.6 28.9 62.1 28.4 61.2 28.4C60.5 28.4 60.7 29.4 61.5 30.0C62.3 30.6 62.9 32.2 62.9 33.7C62.9 34.1 62.9 35.0 63.0 35.6C63.3 38.8 63.6 39.5 63.8 37.2ZM49.3 38.3C49.5 38.3 49.5 37.9 49.3 37.7C49.2 37.5 48.8 37.5 48.5 37.6C47.9 37.9 48.7 38.6 49.3 38.3ZM32.6 36.9C33.3 36.8 33.7 35.9 33.3 34.9C33.1 34.5 32.9 34.0 32.9 33.6C32.8 33.2 32.6 32.7 32.4 32.4C32.2 32.1 32.0 31.6 31.8 31.2C31.3 29.9 29.2 27.0 28.3 26.2C28.1 26.1 27.8 25.8 27.5 25.6C27.3 25.4 26.9 25.1 26.5 25.0C26.2 24.8 25.7 24.6 25.5 24.4C24.9 24.0 24.7 23.9 23.9 23.8C23.5 23.7 22.8 23.5 22.3 23.3C21.1 22.8 20.0 22.8 19.4 23.2C18.7 23.7 19.2 24.3 20.9 24.8C23.5 25.6 25.8 27.8 27.0 30.4C27.1 30.7 27.4 31.1 27.6 31.4C27.8 31.8 28.0 32.3 28.1 32.5C28.2 32.7 28.4 33.3 28.6 33.7C28.8 34.2 29.1 34.9 29.2 35.3C29.6 37.0 30.1 37.3 32.6 36.9ZM18.3 35.1C18.7 34.7 19.5 34.0 20.1 33.4C20.8 32.8 21.4 32.3 21.8 32.1C22.7 31.6 22.7 31.3 21.8 30.4C20.8 29.5 20.4 29.7 18.7 31.4C17.2 33.0 17.1 33.1 16.8 34.2C16.2 35.9 16.9 36.3 18.3 35.1ZM15.2 31.6C15.3 31.5 15.8 31.1 16.2 30.7C16.7 30.3 17.2 29.9 17.3 29.8C18.2 29.2 18.0 28.1 16.9 28.1C15.2 28.1 13.3 30.4 14.0 31.5C14.2 31.9 14.8 31.9 15.2 31.6ZM47.9 29.4C48.4 29.3 48.5 29.2 48.3 29.1C47.7 28.7 43.0 28.9 43.0 29.3C43.0 29.6 46.8 29.7 47.9 29.4ZM11.6 29.0C11.8 28.8 11.9 28.5 11.7 28.3C11.5 28.2 11.1 28.4 10.9 28.6C10.6 29.1 11.1 29.4 11.6 29.0ZM42.1 26.9C45.7 26.4 45.8 25.9 42.3 25.8C40.0 25.8 39.6 25.9 39.5 26.4C39.5 27.0 40.1 27.1 42.1 26.9ZM35.2 25.8C35.8 25.5 36.0 24.7 35.8 24.0C35.5 23.3 35.7 22.8 36.2 22.5C36.8 22.1 37.1 22.2 37.6 22.9C38.0 23.4 39.6 23.6 40.4 23.2C41.4 22.7 40.9 22.4 39.1 22.4C37.7 22.4 37.5 22.3 37.4 21.8C37.2 21.2 37.1 21.0 36.3 20.7C35.0 20.1 35.1 19.1 36.4 18.8C37.6 18.5 37.7 18.4 37.7 16.1C37.8 13.7 37.8 13.8 35.1 13.3C34.2 13.1 33.2 13.0 32.9 12.9C32.5 12.8 31.8 12.6 31.1 12.6C30.5 12.5 29.7 12.4 29.2 12.3C26.5 11.9 26.7 11.5 26.7 17.8C26.7 23.3 26.6 22.6 27.8 23.9C28.3 24.4 28.6 24.7 29.0 24.8C29.4 25.0 29.8 25.2 29.9 25.3C30.7 25.9 34.4 26.2 35.2 25.8ZM21.3 22.0C21.8 21.9 22.2 21.9 22.6 21.9C23.4 22.0 23.9 21.9 24.2 21.6C24.4 21.4 24.4 21.4 24.4 17.1C24.4 11.5 24.5 11.7 22.1 11.3C20.0 11.0 19.3 11.1 19.1 11.7C18.9 12.2 19.1 20.7 19.2 21.2C19.6 22.1 20.1 22.4 21.3 22.0ZM46.0 20.9C46.6 20.3 47.1 20.1 48.5 20.0C50.6 19.8 50.7 19.7 50.7 15.7C50.8 12.4 50.7 12.4 50.2 12.0C49.8 11.8 49.4 11.7 48.8 11.9C48.5 12.0 47.8 12.2 47.2 12.3C45.6 12.5 43.5 12.9 42.4 13.2C41.8 13.3 41.3 13.4 41.2 13.4C40.7 13.4 40.1 13.6 39.8 14.0C39.2 14.6 39.2 16.3 39.8 17.2C40.2 17.8 40.2 17.8 39.8 18.6C39.5 19.4 39.6 19.9 40.3 20.3C40.7 20.5 40.8 20.4 42.0 20.1C43.6 19.6 43.6 19.7 43.2 18.5C42.9 17.7 42.9 17.7 43.6 17.8C44.8 17.9 45.2 18.3 45.4 19.3C45.4 19.7 45.2 20.0 44.6 20.2C44.3 20.3 44.2 20.4 44.2 20.5C44.1 21.4 45.3 21.7 46.0 20.9Z');
  const SHAPE = new Path2D('M50.6 68.0C45.0 67.8 44.6 67.7 44.8 67.0C45.0 66.3 44.8 66.0 43.4 64.5L42.1 63.2L38.9 63.2C35.7 63.1 34.7 63.0 34.0 62.6C33.6 62.4 33.6 62.5 34.5 61.6L35.2 60.8L34.3 59.8L33.3 58.8L33.3 57.9C33.4 56.6 33.4 56.6 31.9 55.0L30.6 53.7L29.3 54.9C28.7 55.6 28.1 56.2 28.1 56.3C28.1 56.4 27.7 56.9 27.3 57.4C26.3 58.4 26.2 58.6 26.1 59.6C25.9 61.3 25.8 61.5 25.4 61.9C24.9 62.5 24.9 62.7 25.2 63.2C25.9 64.2 25.6 64.4 22.6 64.5C21.3 64.6 20.1 64.6 19.9 64.6C19.2 64.7 10.7 64.4 8.4 64.1C7.7 64.1 7.0 64.0 7.0 64.0C6.9 64.0 6.4 63.6 5.9 63.1C5.4 62.6 4.8 62.0 4.6 61.9C4.2 61.6 4.2 61.6 4.2 60.5L4.1 59.4L3.2 58.4L2.2 57.4L2.2 48.3L2.2 39.2L2.6 38.7C3.1 38.2 3.3 37.4 3.4 36.4C3.4 35.9 3.4 35.5 3.4 35.4C3.4 35.3 3.9 34.7 4.5 34.1C5.2 33.4 5.7 32.8 5.7 32.7C5.7 32.6 5.3 32.1 4.8 31.6C3.7 30.6 3.7 30.5 4.0 29.8C4.3 29.2 7.0 26.4 7.7 26.0C8.0 25.8 8.5 25.5 8.8 25.3C9.6 24.7 12.1 23.5 13.4 23.2C14.7 22.9 14.7 22.9 15.9 21.7L17.1 20.4L17.1 16.0C17.1 10.9 17.1 11.3 16.2 10.3C14.9 9.1 15.7 7.9 18.2 7.1C18.7 6.9 19.3 6.7 19.6 6.5C20.2 6.2 20.7 6.1 22.1 5.9C22.5 5.8 23.5 5.7 24.3 5.5C26.1 5.2 27.5 5.2 28.8 5.6C29.4 5.7 30.5 5.9 31.4 6.0C32.9 6.1 34.4 6.3 35.0 6.5C35.5 6.7 38.2 7.1 39.0 7.2C40.1 7.2 42.6 7.7 44.1 8.0C44.7 8.2 46.3 8.5 47.7 8.6C49.9 9.0 52.5 9.6 53.1 9.9C53.3 10.0 53.6 10.3 54.0 10.7L54.7 11.3L55.9 10.1C57.3 8.6 57.3 8.8 56.7 7.2C56.0 5.5 56.6 4.1 58.1 3.6C60.0 3.1 61.4 5.0 60.5 7.2C60.3 7.8 60.3 7.8 60.2 12.5L60.2 17.2L61.4 18.5L62.6 19.7L65.0 19.7C68.1 19.6 70.0 19.9 71.5 20.5C72.2 20.8 72.5 20.8 73.8 20.9C75.4 21.0 75.8 21.1 76.8 21.6C77.1 21.8 77.9 22.0 78.4 22.2C82.2 23.1 82.8 24.7 82.0 30.9C81.8 32.0 81.7 33.5 81.6 34.4C81.5 35.9 81.4 37.2 81.2 38.9L81.1 39.7L82.8 41.4L84.5 43.2L85.4 43.1C86.6 43.1 86.9 43.2 87.9 44.3C88.5 45.1 88.6 45.2 88.6 45.5C88.6 45.9 88.6 46.0 89.1 46.5C89.4 46.8 89.8 47.3 90.0 47.5C90.2 47.8 90.5 48.3 90.7 48.6C91.3 49.5 91.5 50.2 91.3 51.1C91.2 51.4 91.2 51.7 91.4 52.6C91.9 55.5 91.7 56.6 90.6 57.9C90.1 58.4 90.1 58.4 90.1 59.0C90.1 60.1 89.4 61.3 87.8 63.1C87.1 63.8 86.9 64.1 86.8 64.5C86.6 65.2 86.4 65.3 85.3 65.5C83.6 65.9 77.0 66.0 74.1 65.7C70.8 65.4 70.9 65.4 71.4 64.9C72.1 64.2 72.1 63.9 71.0 62.7C70.0 61.7 69.1 60.3 68.9 59.7C68.8 59.4 68.4 59.0 67.5 58.1L66.2 56.8L65.1 58.0C63.8 59.3 63.3 60.1 62.9 61.3C62.7 62.3 61.8 64.0 61.1 64.7C60.3 65.6 60.1 66.4 60.5 67.1C60.8 67.5 60.7 67.6 59.9 67.9C59.4 68.0 53.0 68.1 50.6 68.0Z');
  const PI2 = Math.PI * 2, TX = 215, TW = 190, SC = TW / 96, GRAV = 2700;
  let W = 0, H = 0, k = 1, base = 0;                       // world units on screen, ground line
  let load = 0, flags = [], cheer = null;              // burgers of the order on the wagon; the leaders' flags; the "you passed" banner
  /* A level lasts LEN seconds. Each has its own hour of the day and one new thing to watch
     for; after the last one the days go round again with everything together, and faster. */
  const LEN = 22;
  const LEVELS = [
    { name: 'שקיעה', tip: 'קופצים ואוספים', kinds: ['cow', 'hay', 'pit'], sky: ['#2b1a3f', '#a8405f', '#ff8a4a', '#ffc46b'], sun: '#ffd27a', far: '#7a3358', near: '#54264a', dark: 0 },
    { name: 'לילה', tip: 'זהירות, דברים מתגלגלים', kinds: ['roll', 'roll', 'cow', 'pit'], sky: ['#050716', '#0f1638', '#1f2a5c', '#3a4680'], sun: '#cfd8ff', far: '#1b2350', near: '#111738', dark: .42, stars: 1 },
    { name: 'גשם', tip: 'המכשולים באים בזוגות', kinds: ['cow', 'hay', 'pit'], two: .75, sky: ['#28323d', '#4a5966', '#74838d', '#a3adb0'], sun: '#dfe6ea', far: '#47545c', near: '#333e46', dark: .2, rain: 1 },
    { name: 'זריחה', tip: 'עורב באוויר? נשארים על הקרקע', kinds: ['crow', 'crow', 'cow', 'pit'], sky: ['#5b6fb5', '#c58bb8', '#ffb59a', '#ffe3a6'], sun: '#fff0b8', far: '#8a6a9a', near: '#5f4a78', dark: 0 },
    { name: 'צהריים', tip: 'רמזור? מחזיקים חזק וקופצים גבוה', kinds: ['tall', 'tall', 'crow', 'roll'], sky: ['#2f8fd8', '#62b4ea', '#a5d8f2', '#e2f4f2'], sun: '#fffbe0', far: '#6fa38b', near: '#47806a', dark: 0 },
    { name: 'סופת חול', tip: 'עכשיו הכול ביחד', kinds: ['cow', 'hay', 'pit', 'roll', 'crow', 'tall'], two: .3, sky: ['#6b4220', '#a86a2c', '#d99a48', '#edc27c'], sun: '#ffe2a0', far: '#94602f', near: '#6d431f', dark: .1, sand: 1 },
  ];
  const themeOf = l => LEVELS[(l - 1) % LEVELS.length];
  const mix = (a, b, u) => { if (u >= 1 || a === b) return b; const c = i => { const p = parseInt(a.slice(i, i + 2), 16), q = parseInt(b.slice(i, i + 2), 16); return p + (q - p) * u | 0; }; return `rgb(${c(1)},${c(3)},${c(5)})`; };
  let level = 1, lt = 0, card = 0, magnet = 0, gift = false, extra = 0, hutX = 0;
  let t, dist, speed, y, vy, held, lives, safe, count, things, burgers, fx, trail, nextAt, over, bump, puff;

  // Everyone sees the same 800 units of road. A wide screen used to show obstacles from much further away,
  // which is not fair in a contest: now it gets the same view, centred, with dark sides.
  let side = 0;
  function view() {
    const v = A.view(); k = Math.min(v.W / 800, v.H / 1150); W = 800; side = (v.W / k - W) / 2; H = v.H / k; base = H - (H > 1250 ? 330 : 240);
  }
  function begin(start) {
    view(); t = dist = 0; speed = 430; y = 0; vy = 0; held = false; lives = 3; safe = 0; count = 0; spot = place(); moved = 0; load = start; cheer = null; for (const f of flags) { f.x = W + 400; f.gone = false; } over = 0; bump = 0; puff = 0;
    things = []; burgers = []; fx = []; trail = []; nextAt = 900; hutX = 40; level = 1; lt = 0; card = 1.9; magnet = 0; gift = true;
  }
  const down = () => { if (over) return; held = true; if (y === 0) { vy = 1040; S.tone(170, 420, .16, .14, 'triangle'); } };
  const up = () => { held = false; };

  function plan() {                                         // the next obstacle, with burgers around it
    const L = themeOf(level), kinds = level > LEVELS.length ? LEVELS[5].kinds : L.kinds, kind = kinds[Math.random() * kinds.length | 0], X = W + 140, m = Math.random() * 9;
    const two = (kind === 'cow' || kind === 'hay') && Math.random() < (level > LEVELS.length ? .5 : L.two || 0);
    // a rolling bale comes faster than the ground: it starts further, so both meet the tractor together
    things.push({ skin: Math.random(), kind, x: kind === 'roll' ? X + (X - TX - 100) * ROLL : X, m });
    if (two) things.push({ skin: Math.random(), kind, x: X + 105, m: Math.random() * 9 });
    const c = X + (two ? 52 : 0), n = 5;
    if (kind === 'crow') for (let i = 0; i < 5; i++) burgers.push({ x: X - 150 + i * 75, y: 42 });
    else for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1; burgers.push({ x: c + u * 190, y: (kind === 'tall' ? 320 : 250) - u * u * 120 }); }
    const gap = speed * (1.25 + Math.random() * .7) + 170;
    if (Math.random() < .7) { const m_ = 3 + (Math.random() * 3 | 0); for (let i = 0; i < m_; i++) burgers.push({ x: X + 330 + i * 72, y: 42 }); }
    if (gift && lt > 5) { gift = false; burgers.push({ x: X + 330 + 72 * 2, y: 235, kind: level % 2 ? 'gold' : 'magnet' }); }     // one treat in every level
    nextAt = dist + Math.max(gap, 560);
  }
  /* The player's real place among everyone: by his own record, and by this game once it is better than the record. */
  let rivals = [], mine = 0, spot = 0, moved = 0;
  const place = () => { const b = Math.max(mine, count); return b ? 1 + rivals.filter(q => q >= b).length : rivals.length + 1; };
  function nextLevel() {
    level++; lt = 0; card = 2.4; hutX = W + 60;             // every level passes by הבקתה itself
    gift = true; nextAt = Math.max(nextAt, dist + speed * 1.5);
    if (level % 3 === 1 && level < 11 && lives < 3) { lives++; extra = 1; } else extra = 0;
    [392, 523, 659, 784].forEach((f, i) => setTimeout(() => S.bell(f, .16), i * 90));
  }
  function hit() {
    lives--; safe = 1.5; bump = 1; S.tone(120, 60, .35, .35, 'square'); setTimeout(() => S.tone(210, 130, .5, .16, 'sawtooth'), 90);
    const lost = Math.min(count, 4); count -= lost;
    for (let i = 0; i < lost; i++) fx.push({ b: 1, x: 80, y: y + 90, vx: -120 + Math.random() * 260, vy: 500 + Math.random() * 300, a: 0, l: 1.4 });
    if (lives <= 0) { over = .001; S.boom(); }
  }
  function tick(dt) {
    if (over) { over += dt; speed *= Math.exp(-3 * dt); if (over > 1.3) return A.finish(count); }
    else {
      lt += dt; card -= dt; magnet -= dt; if (lt > LEN) nextLevel();
      const want = Math.min(2200, level <= 6 ? 430 + (level - 1) * 88 + lt * 5.5 : 870 + (level - 6) * 100 + lt * 5.5);
      speed += clamp(want - speed, -260 * dt, 260 * dt);
    }
    if (cheer && (cheer.l -= dt) <= 0) cheer = null; t += dt; dist += speed * dt; safe -= dt; bump *= Math.exp(-5 * dt);
    if (y > 0 || vy > 0) { vy -= (held && vy > 0 ? GRAV * .5 : GRAV) * dt; y += vy * dt; if (y <= 0) { y = 0; vy = 0; puff = 1; S.tone(90, 60, .08, .15); } }
    hutX -= speed * dt; trail.unshift(y); if (trail.length > 90) trail.pop();
    if (!over && dist > nextAt) plan();
    for (const o of things) o.x -= speed * (o.kind === 'roll' ? 1 + ROLL : 1) * dt;
    for (const b of burgers) {
      b.x -= speed * dt;
      if (magnet > 0 && !over && !b.kind && b.x < W * .8) { const u = Math.min(1, 7 * dt); b.x += (TX + 100 - b.x) * u; b.y += (y + 65 - b.y) * u; }
    }
    if (safe <= 0 && !over) for (const o of things) {
      const w = o.kind === 'pit' ? 34 : 38, h = o.kind === 'pit' ? 8 : o.kind === 'cow' ? 74 : o.kind === 'tall' ? 138 : 66;
      const a = o.kind === 'pit' ? TX + 60 : TX + 34, b = o.kind === 'pit' ? TX + 130 : TX + 168;
      if (!o.done && o.x + w > a && o.x - w < b && (o.kind === 'crow' ? y > 62 && y < 260 : y < h)) { o.done = 1; hit(); break; }
    }
    for (const b of burgers) if (!over && !b.got && Math.abs(b.x - (TX + 100)) < 118 && Math.abs(b.y - (y + 65)) < 95) {
      b.got = 1; count += b.kind === 'gold' ? 5 : b.kind ? 0 : 1; S.pop(3 + count % 40);
      if (b.kind === 'magnet') magnet = 6; if (b.kind) { S.bell(1047, .18); fx.push({ say: b.kind === 'gold' ? '+5' : 'מגנט!', x: b.x, y: b.y + 60, vx: 0, vy: 700, a: 0, l: 1, m: 1 }); if (b.kind === 'magnet') continue; }
      fx.push({ b: 1, fly: 1, x: b.x, y: b.y, l: .32, m: .32 });
    }
    // A flag stands where its owner's score is: it comes closer with every burger, and once passed it stays behind.
    for (const f of flags) {
      const left_ = f.score - count + 1;
      if (f.gone) { f.x -= speed * dt; continue; }
      f.x += ((left_ > 12 ? W + 400 : TX + 250 + (left_ - 1) * 42) - f.x) * Math.min(1, 3.5 * dt);
      if (left_ <= 0 && !over) {
        f.gone = true; const place = 1 + flags.filter(q => !q.me && q.score >= count).length;
        cheer = { l: 2.4, a: f.me ? 'שברת את השיא שלך!' : `עקפת את ${f.name}!`, b: f.me ? '' : place === 1 ? 'מקום ראשון' : place === 2 ? 'מקום שני' : 'מקום שלישי' };
        [523, 659, 784, 1047].forEach((q, i) => setTimeout(() => S.bell(q, .2), i * 110));
      }
    }
    moved = Math.max(0, moved - dt); const at_ = place(); if (at_ !== spot) { if (at_ < spot) moved = .5; spot = at_; }
    things = things.filter(o => o.x > -200); burgers = burgers.filter(b => b.x > -90 && !b.got);
    for (const f of fx) { f.l -= dt; if (!f.fly) { f.vy -= 1900 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.a += 6 * dt; } }
    fx = fx.filter(f => f.l > 0);
  }

  const hill = (seed, amp, step, sh, top, col) => {         // one parallax ridge
    g.fillStyle = col; g.beginPath(); g.moveTo(0, base + 4);
    for (let X = -(sh % step) - step; X < W + step * 2; X += step) { const i = Math.round((X + sh) / step), h = top + amp * Math.sin(i * seed) * Math.cos(i * 1.7); g.quadraticCurveTo(X - step / 2, base - h - amp * .5, X, base - h); }
    g.lineTo(W, base + 4); g.fill();
  };
  function cow(X, Y, m) {
    const l = Math.sin(m) * 3; g.save(); g.translate(X, Y); g.lineCap = 'round';
    g.strokeStyle = '#fff'; g.lineWidth = 11; for (const q of [-36, -20, 20, 36]) { g.beginPath(); g.moveTo(q, -34); g.lineTo(q, -5); g.stroke(); }
    g.fillStyle = '#2a1a14'; for (const q of [-36, -20, 20, 36]) g.fillRect(q - 6, -7, 12, 7);
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(52, -68); g.quadraticCurveTo(66, -52, 60 + l, -30); g.stroke(); g.fillStyle = '#1c1410'; g.beginPath(); g.arc(60 + l, -28, 6, 0, PI2); g.fill();
    g.fillStyle = '#f2a3a0'; g.beginPath(); g.ellipse(20, -30, 14, 9, 0, 0, PI2); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-52, -82, 106, 52, 22); g.fill();
    g.save(); g.clip(); g.fillStyle = '#1c1410'; for (const [a, b, c, d] of [[-30, -78, 18, 15], [14, -54, 20, 15], [44, -80, 16, 18], [-46, -42, 12, 10]]) { g.beginPath(); g.ellipse(a, b, c, d, .4, 0, PI2); g.fill(); } g.restore();
    g.translate(-54, -82 + l * .6); g.fillStyle = '#1c1410'; g.beginPath(); g.ellipse(-20, -8, 9, 5, -.5, 0, PI2); g.ellipse(20, -10, 9, 5, .5, 0, PI2); g.fill();
    g.fillStyle = '#e9d9a8'; g.fillRect(-13, -24, 5, 10); g.fillRect(8, -24, 5, 10);
    g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-17, -17, 34, 38, 13); g.fill(); g.fillStyle = '#1c1410'; g.beginPath(); g.ellipse(9, -5, 8, 11, 0, 0, PI2); g.fill();
    g.fillStyle = '#f2a3a0'; g.beginPath(); g.roundRect(-20, 7, 40, 20, 10); g.fill(); g.fillStyle = '#8c4a48'; g.beginPath(); g.arc(-8, 17, 3, 0, PI2); g.arc(8, 17, 3, 0, PI2); g.fill();
    g.fillStyle = '#1c1410'; g.beginPath(); g.arc(-8, -3, 3.4, 0, PI2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(9, -3, 3.4, 0, PI2); g.fill(); g.restore();
  }
  function crow(X, Y, m) {
    const f = Math.sin(m * 2.4); g.save(); g.translate(X, Y); g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = 4; g.fillStyle = '#17131a';
    g.beginPath(); g.moveTo(34, 2); g.lineTo(62, -10); g.lineTo(60, 12); g.closePath(); g.stroke(); g.fill();
    g.beginPath(); g.ellipse(4, 0, 40, 19, 0, 0, PI2); g.stroke(); g.fill(); g.beginPath(); g.arc(-34, -10, 17, 0, PI2); g.stroke(); g.fill();
    g.beginPath(); g.ellipse(4, 0, 38, 17, 0, 0, PI2); g.fill();
    g.fillStyle = '#ffb020'; g.beginPath(); g.moveTo(-48, -14); g.lineTo(-72, -5); g.lineTo(-47, -2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(-39, -14, 5, 0, PI2); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(-40, -14, 2.4, 0, PI2); g.fill();
    g.fillStyle = '#2f2836'; g.beginPath(); g.moveTo(-14, -6); g.quadraticCurveTo(2, -62 * f - 10, 38, -58 * f); g.quadraticCurveTo(34, -18 * f, 24, 2); g.closePath(); g.stroke(); g.fill(); g.restore();
  }
  function treat(X, Y, kind) {
    const q = calm ? 1 : 1 + .07 * Math.sin(t * 8); g.save(); g.translate(X, Y); g.scale(q, q);
    const w = g.createRadialGradient(0, 0, 20, 0, 0, 74); w.addColorStop(0, kind === 'gold' ? '#ffe45ce6' : '#8fe0ffe6'); w.addColorStop(1, '#ffffff00'); g.fillStyle = w; g.beginPath(); g.arc(0, 0, 74, 0, PI2); g.fill();
    if (kind === 'gold') { A.food('burger', 0, 0, 84, 0); g.fillStyle = '#ffd23c'; g.strokeStyle = '#1a0d02'; g.lineWidth = 8; g.lineJoin = 'round'; g.font = '700 34px Heebo,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'ltr'; g.strokeText('+5', 0, 48); g.fillText('+5', 0, 48); }
    else { g.lineCap = 'butt'; for (const [w_, c] of [[30, '#fff'], [21, '#e02a22']]) { g.lineWidth = w_; g.strokeStyle = c; g.beginPath(); g.moveTo(-23, 32); g.lineTo(-23, 0); g.arc(0, 0, 23, Math.PI, 0); g.lineTo(23, 32); g.stroke(); } g.fillStyle = '#d8dee2'; g.fillRect(-34, 18, 22, 15); g.fillRect(12, 18, 22, 15); }
    g.restore();
  }
  function flag(f) {
    const X = f.x, Y = base - 6, c = [['#ffc928', '#1a0d02'], ['#dfe5ea', '#1a0d02'], ['#d98a4a', '#1a0d02']][f.rank - 1], w = 218, h = 96, v = i => calm ? 0 : Math.sin(t * 5 - i * .9) * 5 * (i / 6);
    if (X < -260 || X > W + 40) return;
    g.save(); g.translate(X, Y); g.fillStyle = '#16100b'; g.beginPath(); g.roundRect(-6, -306, 12, 308, 5); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(-3, -303, 6, 303, 3); g.fill(); g.fillStyle = c[0]; g.beginPath(); g.arc(0, -308, 10, 0, PI2); g.fill();
    g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(5 + w * i / 6, -298 + v(i)); for (let i = 6; i >= 0; i--) g.lineTo(5 + w * i / 6, -298 + h + v(i)); g.closePath(); g.fillStyle = c[0]; g.fill(); g.strokeStyle = '#16100b'; g.lineWidth = 4; g.lineJoin = 'round'; g.stroke();
    g.fillStyle = c[1]; g.beginPath(); g.arc(w - 26, -298 + 29 + v(5), 20, 0, PI2); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillStyle = c[0]; g.font = '400 29px "Secular One",Heebo,sans-serif'; g.fillText(f.rank, w - 26, -297 + 29 + v(5));
    g.fillStyle = c[1]; g.font = '700 30px Heebo,Arial,sans-serif'; g.fillText(f.me ? 'השיא שלך' : f.name, (w - 46) / 2 + 4, -298 + 30 + v(3), w - 62); g.font = '400 34px "Secular One",Heebo,sans-serif'; g.fillText(f.score, w / 2 + 4, -298 + 70 + v(3)); g.restore();
  }
  /* ---- הבקתה itself, after the owner's photo: the tent with its bulbs, the counter and
     the wooden sign, the wall of road signs, the tables and the red napkin boxes ---- */
  const SHOW_HUT = false;                                 // 24.12: the owner did not like the drawing yet; kept here until it is right
  const HUT = 980, box_ = (X, Y, w, h, r, f, s) => { g.beginPath(); g.roundRect(X, Y, w, h, r); g.fillStyle = f; g.fill(); if (s) { g.strokeStyle = s; g.lineWidth = 3; g.stroke(); } };
  const mark = (X, Y, z, c) => {                            // the burger of the logo, in lines
    g.strokeStyle = c; g.lineWidth = z * .11; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X - z / 2, Y - z * .08); g.bezierCurveTo(X - z / 2, Y - z * .62, X + z / 2, Y - z * .62, X + z / 2, Y - z * .08); g.closePath(); g.stroke();
    g.beginPath(); g.moveTo(X - z / 2, Y + z * .1); for (let i = 0; i < 4; i++) g.quadraticCurveTo(X - z / 2 + (i + .5) * z / 4, Y + z * (i % 2 ? .02 : .2), X - z / 2 + (i + 1) * z / 4, Y + z * .1); g.stroke();
    g.beginPath(); g.moveTo(X - z / 2, Y + z * .27); g.lineTo(X + z / 2, Y + z * .27); g.stroke(); g.beginPath(); g.roundRect(X - z / 2, Y + z * .4, z, z * .16, z * .07); g.stroke();
  };
  function napkins(X, Y, s) {                               // the red napkin box from the tables
    g.save(); g.translate(X, Y); g.scale(s, s); g.fillStyle = '#fff'; g.strokeStyle = '#b9b2a8'; g.lineWidth = 2; g.beginPath(); g.moveTo(-13, -72); g.lineTo(-8, -98); g.lineTo(1, -86); g.lineTo(12, -96); g.lineTo(13, -72); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-31, -76); g.lineTo(31, -76); g.quadraticCurveTo(38, -74, 39, -64); g.lineTo(44, -4); g.quadraticCurveTo(44, 0, 38, 0); g.lineTo(-38, 0); g.quadraticCurveTo(-44, 0, -44, -4); g.lineTo(-39, -64); g.quadraticCurveTo(-38, -74, -31, -76); g.closePath(); g.fillStyle = '#d8261c'; g.fill(); g.strokeStyle = '#16100b'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#ff6a55'; g.beginPath(); g.roundRect(-30, -71, 60, 6, 3); g.fill(); mark(0, -37, 42, '#16100b'); g.restore();
  }
  function bulbs(X1, Y1, X2, Y2, sag, n) {
    const at = u => [X1 + (X2 - X1) * u, Y1 + (Y2 - Y1) * u + sag * 4 * u * (1 - u)];
    g.strokeStyle = '#16100b'; g.lineWidth = 3; g.beginPath(); for (let i = 0; i <= 16; i++) g.lineTo(...at(i / 16)); g.stroke();
    for (let i = 0; i < n; i++) { const [a, b] = at((i + .5) / n); g.fillStyle = '#ffd77a38'; g.beginPath(); g.arc(a, b + 15, 27, 0, PI2); g.fill(); g.fillStyle = '#16100b'; g.fillRect(a - 4, b - 1, 8, 9); g.fillStyle = '#fff1bd'; g.beginPath(); g.ellipse(a, b + 16, 7, 10, 0, 0, PI2); g.fill(); }
  }
  function chair(X, Y, d) {
    g.strokeStyle = '#17130f'; g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo(X - 22, Y - 44); g.lineTo(X - 26, Y); g.moveTo(X + 22, Y - 44); g.lineTo(X + 26, Y); g.moveTo(X - 22 * d, Y - 44); g.lineTo(X - 28 * d, Y - 100); g.stroke(); g.lineWidth = 3; g.beginPath(); for (const q of [-12, -4]) { g.moveTo(X + q * d, Y - 46); g.lineTo(X + (q - 8) * d, Y - 98); } g.stroke(); box_(X - 28, Y - 50, 56, 9, 4, '#17130f'); g.lineWidth = 10; g.strokeStyle = '#17130f'; g.beginPath(); g.moveTo(X - 32 * d, Y - 101); g.lineTo(X - 6 * d, Y - 103); g.stroke();
  }
  /* The same three obstacles in different clothes, all from הבקתה. What counts as a hit
     depends on the kind alone, so the looks never change how hard the game is. */
  function shesh(X, Y) {                                    // an open backgammon board, standing
    g.save(); g.translate(X, Y); box_(-47, -76, 94, 76, 5, '#7a431c', '#16100b'); for (const e of [-1, 1]) {
      const a = e < 0 ? -41 : 3; g.fillStyle = '#e9c88d'; g.fillRect(a, -70, 38, 64);
      for (let i = 0; i < 4; i++) { const q = a + i * 9.5; g.fillStyle = i % 2 ? '#b3261c' : '#2a1508'; g.beginPath(); g.moveTo(q, -70); g.lineTo(q + 9.5, -70); g.lineTo(q + 4.75, -43); g.fill(); g.fillStyle = i % 2 ? '#2a1508' : '#b3261c'; g.beginPath(); g.moveTo(q, -6); g.lineTo(q + 9.5, -6); g.lineTo(q + 4.75, -33); g.fill(); }
    }
    for (const [a, b, c] of [[-36, -64, '#fff'], [-36, -55, '#fff'], [-36, -46, '#fff'], [-8, -12, '#16100b'], [-8, -21, '#16100b'], [17, -12, '#fff'], [17, -21, '#fff'], [36, -64, '#16100b'], [36, -55, '#16100b']]) { g.fillStyle = c; g.beginPath(); g.arc(a, b, 5, 0, PI2); g.fill(); g.strokeStyle = c === '#fff' ? '#8d7a63' : '#6b5a4a'; g.lineWidth = 1.5; g.stroke(); }
    g.fillStyle = '#c9a13a'; g.fillRect(-3, -62, 6, 9); g.fillRect(-3, -22, 6, 9);
    for (const [a, b, r_] of [[-27, -36, .3], [27, -39, -.2]]) { g.save(); g.translate(a, b); g.rotate(r_); box_(-7, -7, 14, 14, 3, '#fff', '#16100b'); g.fillStyle = '#16100b'; for (const [c, d] of [[-3, -3], [3, 3], [0, 0], [3, -3], [-3, 3]]) { g.beginPath(); g.arc(c, d, 1.5, 0, PI2); g.fill(); } g.restore(); }
    g.restore();
  }
  function light(X, Y) {                                    // the traffic light from the entrance, on its concrete block
    g.save(); g.translate(X, Y); box_(-42, -17, 84, 17, 3, '#a39b8d', '#16100b'); box_(-32, -164, 64, 150, 7, '#191c1f', '#fff'); box_(-29, -161, 58, 144, 5, '#22272b');
    [['#ff2d1c', '#ffb09c', -137], ['#ffc414', '#fff3b0', -90], ['#1fd8cf', '#d2fffb', -43]].forEach(([a, b, c]) => {
      const w = g.createRadialGradient(0, c, 8, 0, c, 40); w.addColorStop(0, a + '99'); w.addColorStop(1, a + '00'); g.fillStyle = w; g.fillRect(-42, c - 40, 84, 80); g.fillStyle = a; g.beginPath(); g.arc(0, c, 20, 0, PI2); g.fill(); g.strokeStyle = '#0b0d0f'; g.lineWidth = 3; g.stroke(); g.fillStyle = b; g.beginPath(); g.ellipse(6, c + 4, 9, 4, .5, 0, PI2); g.fill();
    });
    g.restore();
  }
  const lying = (X, Y) => {                                 // the same light on its side, low enough for the first level
    g.save(); g.translate(X, Y); box_(-40, -30, 80, 30, 4, '#a39b8d', '#16100b'); g.fillStyle = '#857d70'; g.fillRect(-34, -12, 30, 4); g.fillRect(8, -20, 24, 4); box_(-48, -72, 96, 42, 6, '#191c1f', '#fff');
    [['#ff2d1c', '#ffb09c', -31], ['#ffc414', '#fff3b0', 0], ['#1fd8cf', '#d2fffb', 31]].forEach(([c, b, q]) => { const w = g.createRadialGradient(q, -51, 5, q, -51, 24); w.addColorStop(0, c + '99'); w.addColorStop(1, c + '00'); g.fillStyle = w; g.fillRect(q - 24, -72, 48, 42); g.fillStyle = c; g.beginPath(); g.arc(q, -51, 13, 0, PI2); g.fill(); g.fillStyle = b; g.beginPath(); g.ellipse(q + 4, -48, 6, 3, .5, 0, PI2); g.fill(); });
    g.restore();
  };
  const record = (X, Y) => { g.save(); g.translate(X, Y - 44); g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 43, 0, PI2); g.stroke(); sign_.vinyl(0, 0, 43); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 3.5, 0, PI2); g.fill(); g.strokeStyle = '#ffffff66'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 33, -.9, -.2); g.stroke(); g.restore(); };
  const tyre = (X, Y) => { g.save(); g.translate(X, Y - 44); g.fillStyle = '#1d1916'; g.beginPath(); g.arc(0, 0, 43, 0, PI2); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.5; g.stroke(); g.strokeStyle = '#5a5049'; g.lineWidth = 7; for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a + .16) * 40, Math.sin(a + .16) * 40); g.stroke(); } g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(0, 0, 20, 0, PI2); g.fill(); g.fillStyle = '#1d1916'; g.beginPath(); g.arc(0, 0, 7, 0, PI2); g.fill(); g.restore(); };
  const crate = (X, Y) => {                                 // a crate of cola
    g.save(); g.translate(X, Y); for (const q of [-28, -9, 10, 29]) A.food('cola', q, -62, 34, 0); box_(-44, -52, 88, 52, 5, '#d8261c', '#16100b'); g.fillStyle = '#8f140d'; for (const q of [-32, -4, 24]) { g.beginPath(); g.roundRect(q - 6, -43, 22, 12, 4); g.fill(); } g.fillStyle = '#ff6a55'; g.fillRect(-40, -22, 80, 4); g.restore();
  };
  const box = (X, Y) => napkins(X, Y, 1);
  const LOOKS = {
    hay: [box, shesh, box, lying, box, shesh, box, lying, crate, (X, Y) => hay(X, Y)],   // the red napkin box is the owner's favourite
    tall: [light, light, light, (X, Y) => { hay(X, Y); hay(X, Y - 74); }],
    roll: [record, tyre, (X, Y) => hay(X, Y)],
  };
  const look = (kind, o) => LOOKS[kind][(o.skin || 0) * LOOKS[kind].length | 0];
  const sign_ = {
    round: (X, Y, z) => { g.beginPath(); g.moveTo(X, Y - z); g.lineTo(X + z, Y + z * .78); g.lineTo(X - z, Y + z * .78); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#d8261c'; g.lineWidth = z * .28; g.stroke(); g.strokeStyle = '#16100b'; g.lineWidth = z * .13; g.beginPath(); g.arc(X, Y + z * .22, z * .27, .4, 5.2); g.stroke(); },
    diamond: (X, Y, z) => { g.save(); g.translate(X, Y); g.rotate(Math.PI / 4); box_(-z * .75, -z * .75, z * 1.5, z * 1.5, z * .16, '#ffc928', '#16100b'); g.restore(); mark(X, Y - z * .03, z * .8, '#16100b'); },
    vinyl: (X, Y, z) => { g.fillStyle = '#0d0b0a'; g.beginPath(); g.arc(X, Y, z, 0, PI2); g.fill(); g.strokeStyle = '#3a3532'; g.lineWidth = 2; for (const q of [.55, .75]) { g.beginPath(); g.arc(X, Y, z * q, 0, PI2); g.stroke(); } g.fillStyle = '#ff8a1f'; g.beginPath(); g.arc(X, Y, z * .32, 0, PI2); g.fill(); },
    plate: (X, Y, w, h, c, q) => { box_(X, Y, w, h, 5, c, '#16100b'); g.fillStyle = '#16100b'; g.font = `700 ${h * .74}px Heebo,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(q, X + w / 2, Y + h / 2 + 1, w - 10); },
  };
  // drawn once for this screen size, then only copied: the game stays smooth on older phones
  let hutPic = null, hutKey = 0;
  function hut(X, Y) {
    const z = k * Math.min(devicePixelRatio || 1, 2);
    if (hutKey !== z) { hutPic = document.createElement('canvas'); hutPic.width = Math.ceil((HUT + 80) * z); hutPic.height = Math.ceil(470 * z); const q = hutPic.getContext('2d'); q.scale(z, z); q.translate(40, 450); A.on(q, hutArt); hutKey = document.fonts?.status === 'loading' ? 0 : z; }
    g.drawImage(hutPic, X - 40, Y + 2 - 450, HUT + 80, 470);
  }
  function table(X, z) {                                    // a cable-drum table, a napkin box on it, black chairs around
    chair(X - 74 * z, 0, 1); chair(X + 74 * z, 0, -1); g.fillStyle = '#17130f'; g.fillRect(X - 13, -62, 26, 58); g.beginPath(); g.ellipse(X, -5, 36, 7, 0, 0, PI2); g.fill();
    g.fillStyle = '#8a4f22'; g.beginPath(); g.ellipse(X, -62, 80 * z, 15, 0, 0, PI2); g.fill(); g.strokeStyle = '#16100b'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#dc9444'; g.beginPath(); g.ellipse(X, -69, 80 * z, 15, 0, 0, PI2); g.fill(); g.stroke(); g.strokeStyle = '#a9672a'; g.lineWidth = 2; g.beginPath(); g.ellipse(X, -69, 46 * z, 8, 0, 0, PI2); g.stroke();
    napkins(X, -68, .66);
  }
  const edison = (X, Y, z) => {                             // a bulb hanging from the ridge pole
    const w = g.createRadialGradient(X, Y + 15 * z, 2, X, Y + 15 * z, 62 * z); w.addColorStop(0, '#fff0b8d9'); w.addColorStop(.3, '#ffd06a66'); w.addColorStop(1, '#ffc04a00'); g.fillStyle = w; g.beginPath(); g.arc(X, Y + 15 * z, 62 * z, 0, PI2); g.fill();
    g.fillStyle = '#16100b'; g.fillRect(X - 4 * z, Y - 6 * z, 8 * z, 11 * z); g.fillStyle = '#fff6d2'; g.beginPath(); g.moveTo(X - 4 * z, Y + 5 * z); g.bezierCurveTo(X - 13 * z, Y + 16 * z, X - 10 * z, Y + 32 * z, X, Y + 32 * z); g.bezierCurveTo(X + 10 * z, Y + 32 * z, X + 13 * z, Y + 16 * z, X + 4 * z, Y + 5 * z); g.fill();
  };
  const caps = (X1, Y1, X2, Y2) => {                        // the strip of bottle caps around the window
    const n_ = Math.round(Math.hypot(X2 - X1, Y2 - Y1) / 13), c = ['#e9e4d8', '#3f8f4f', '#c9a13a', '#d8261c', '#e9e4d8', '#4a6fb0']; g.strokeStyle = '#16100b'; g.lineWidth = 14; g.lineCap = 'square'; g.beginPath(); g.moveTo(X1, Y1); g.lineTo(X2, Y2); g.stroke();
    for (let q = 0; q <= n_; q++) { g.fillStyle = c[(q * 5 + 1) % 6]; g.beginPath(); g.arc(X1 + (X2 - X1) * q / n_, Y1 + (Y2 - Y1) * q / n_, 4.4, 0, PI2); g.fill(); }
  };
  function hutArt() {
    const O = '#16100b', E_ = HUT - 6;
    // looking into the tent: the canvas overhead, its ropes, and the light of the bulbs on it
    const tent = () => { g.beginPath(); g.moveTo(-14, -206); g.bezierCurveTo(200, -372, 340, -430, 490, -430); g.bezierCurveTo(640, -430, 780, -372, HUT + 14, -206); g.lineTo(HUT - 8, -4); g.lineTo(8, -4); g.closePath(); };
    tent(); const c = g.createLinearGradient(0, -430, 0, -200); c.addColorStop(0, '#d8b47a'); c.addColorStop(.6, '#a57a45'); c.addColorStop(1, '#6b4a28'); g.fillStyle = c; g.fill();
    g.save(); g.clip(); g.strokeStyle = '#5f4224'; g.lineWidth = 2; g.beginPath(); for (let q = -300; q < HUT; q += 92) { g.moveTo(q, -200); g.lineTo(q + 420, -440); } for (let q = 100; q < HUT + 400; q += 118) { g.moveTo(q, -200); g.lineTo(q - 250, -440); } g.stroke();
    g.strokeStyle = '#e9cb95'; g.lineWidth = 2; g.beginPath(); for (let q = 0; q < 8; q++) { g.moveTo(80 + q * 118, -235 - (q % 3) * 22); g.quadraticCurveTo(140 + q * 118, -262 - (q % 2) * 30, 176 + q * 118, -302); } g.stroke(); g.restore();
    // the kitchen: door, white wall, window with the caps
    box_(20, -240, 590, 236, 0, '#ece6da'); box_(24, -232, 84, 228, 3, '#f4f4f1', '#8f979c'); box_(34, -222, 64, 116, 2, '#a9b4b9', '#8f979c'); box_(34, -96, 64, 84, 2, '#bcd6e4', '#8f979c'); g.fillStyle = O; g.fillRect(90, -112, 13, 5); box_(46, -186, 40, 15, 2, '#fff'); g.fillStyle = '#d8261c'; g.font = '700 13px Heebo,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('עוטף', 66, -178); box_(56, -160, 24, 24, 2, '#f6f3ea', O);
    const st = g.createLinearGradient(176, 0, 440, 0); st.addColorStop(0, '#7d868b'); st.addColorStop(.35, '#c9cfd1'); st.addColorStop(.7, '#939ca1'); st.addColorStop(1, '#6d767b'); g.fillStyle = st; g.fillRect(172, -214, 268, 96); g.fillStyle = '#2b2622'; g.beginPath(); g.arc(238, -180, 21, 0, PI2); g.fill(); g.strokeStyle = '#6d767b'; g.lineWidth = 2; for (const q of [8, 14, 19]) { g.beginPath(); g.arc(238, -180, q, 0, PI2); g.stroke(); }
    g.fillStyle = '#4c4640'; g.fillRect(440, -214, 128, 96); [['#e9dcae', 448, -206, 26, 16], ['#cfe0cf', 478, -208, 30, 14], ['#f3efe2', 514, -206, 20, 30], ['#d9c08a', 538, -204, 26, 44], ['#bcd0dd', 512, -168, 24, 13], ['#e3c9c9', 540, -152, 24, 13], ['#d6e2b8', 512, -148, 24, 13]].forEach(([f, a, b, w, h]) => box_(a, b, w, h, 1, f)); box_(434, -216, 9, 100, 0, '#7b7267');
    caps(170, -218, 570, -218); caps(170, -218, 170, -128); caps(570, -218, 570, -128);
    // the review plaque and the slate by the door
    box_(113, -206, 46, 62, 4, '#c98d4e', O); box_(118, -201, 36, 36, 1, '#fff'); g.fillStyle = O; for (const [a, b] of [[120, -199], [142, -199], [120, -177]]) { g.fillRect(a, b, 10, 10); g.fillStyle = '#fff'; g.fillRect(a + 3, b + 3, 4, 4); g.fillStyle = O; } for (let q = 0; q < 26; q++) g.fillRect(132 + (q * 7) % 20, -198 + (q * 11) % 30, 3, 3); g.fillStyle = '#ffc928'; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(120 + q * 8, -154, 3, 0, PI2); g.fill(); }
    // counter of pine planks, the live-edge shelf on branches
    box_(112, -112, 484, 108, 2, '#c97f3c', O); for (let q = 0; q < 5; q++) { g.fillStyle = ['#d08a45', '#c67b38', '#d69150', '#c47a39', '#cd8642'][q]; g.fillRect(114, -110 + q * 21, 480, 19); g.fillStyle = '#f1d9b2'; g.fillRect(114, -91 + q * 21, 480, 2); g.fillStyle = '#8f5423'; for (let w = 0; w < 4; w++) { g.beginPath(); g.ellipse(150 + ((w * 131 + q * 57) % 420), -101 + q * 21, 4, 2.4, 0, 0, PI2); g.fill(); } }
    g.strokeStyle = '#4e2f18'; g.lineCap = g.lineJoin = 'round'; g.lineWidth = 11; for (const q of [150, 330, 520]) { g.beginPath(); g.moveTo(q, -112); g.lineTo(q + 24, -78); g.lineTo(q + 58, -110); g.moveTo(q + 24, -78); g.lineTo(q + 18, -62); g.stroke(); } g.fillStyle = '#e8bd7c'; g.beginPath(); g.arc(560, -92, 10, 0, PI2); g.fill(); g.strokeStyle = '#7d4a20'; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.moveTo(104, -124); g.quadraticCurveTo(230, -130, 350, -124); g.quadraticCurveTo(480, -130, 606, -122); g.quadraticCurveTo(604, -110, 590, -109); g.quadraticCurveTo(470, -114, 340, -107); g.quadraticCurveTo(220, -112, 116, -106); g.quadraticCurveTo(104, -112, 104, -124); g.closePath(); g.fillStyle = '#e3a55c'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke();
    // on the counter: burger boxes, the wooden speaker, the ordering screen
    box_(186, -138, 40, 13, 2, '#c99a5e', O); A.food('burger', 206, -145, 24, 0); box_(282, -150, 104, 25, 3, '#6b5644', O); g.strokeStyle = '#8b7460'; g.lineWidth = 1.5; for (const q of [-144, -139, -134]) { g.beginPath(); g.moveTo(288, q); g.lineTo(380, q); g.stroke(); }
    box_(470, -130, 40, 7, 2, O); box_(464, -204, 52, 78, 4, O); const sc = g.createLinearGradient(0, -200, 0, -130); sc.addColorStop(0, '#24305e'); sc.addColorStop(1, '#0d1230'); g.fillStyle = sc; g.fillRect(469, -199, 42, 66); g.fillStyle = '#fff'; g.font = '700 12px Heebo,Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('הבקתה', 490, -168);
    // the black beam with the log on it, the glowing heater, the ivy
    box_(14, -262, 612, 24, 2, '#1d1814'); g.fillStyle = '#c79a63'; g.beginPath(); g.moveTo(10, -262); g.quadraticCurveTo(160, -278, 320, -270); g.quadraticCurveTo(500, -280, 634, -262); g.closePath(); g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke();
    const ht = g.createRadialGradient(368, -304, 8, 368, -304, 120); ht.addColorStop(0, '#ff3a1c80'); ht.addColorStop(1, '#ff3a1c00'); g.fillStyle = ht; g.beginPath(); g.arc(368, -304, 120, 0, PI2); g.fill(); g.beginPath(); g.moveTo(288, -326); g.lineTo(446, -320); g.lineTo(440, -280); g.lineTo(300, -284); g.closePath(); g.fillStyle = '#1d1a19'; g.fill(); g.strokeStyle = O; g.lineWidth = 3; g.stroke(); g.fillStyle = '#c21c14'; g.fillRect(326, -317, 106, 31); g.fillStyle = '#ff8a6a'; g.fillRect(326, -304, 106, 6); g.strokeStyle = '#5c0d08'; g.lineWidth = 2; g.beginPath(); for (let q = 336; q < 432; q += 10) { g.moveTo(q, -317); g.lineTo(q, -286); } g.stroke();
    // the wooden sign, burnt at the edges, the burger on its right
    g.save(); g.translate(372, -240); g.rotate(.015); g.beginPath(); g.moveTo(-162, -26); g.lineTo(-150, -39); g.quadraticCurveTo(-60, -45, 30, -39); g.quadraticCurveTo(110, -43, 152, -36); g.lineTo(164, -22); g.quadraticCurveTo(156, 0, 165, 18); g.lineTo(154, 36); g.quadraticCurveTo(60, 42, -30, 37); g.quadraticCurveTo(-110, 43, -152, 36); g.lineTo(-165, 20); g.quadraticCurveTo(-155, -4, -162, -26); g.closePath(); g.lineJoin = 'round';
    const w = g.createLinearGradient(0, -40, 0, 40); w.addColorStop(0, '#a9672f'); w.addColorStop(.35, '#dda05a'); w.addColorStop(.7, '#cc8c48'); w.addColorStop(1, '#8a5124'); g.fillStyle = w; g.fill(); g.strokeStyle = '#2f1a0b'; g.lineWidth = 7; g.stroke(); g.strokeStyle = '#a5692f'; g.lineWidth = 2; g.beginPath(); for (const q of [-22, -8, 12, 27]) { g.moveTo(-148, q); g.quadraticCurveTo(-20, q + 6, 148, q - 2); } g.stroke();
    mark(112, -3, 54, '#1d120a'); g.fillStyle = '#1d120a'; g.font = '400 64px "Secular One",Heebo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText('הַבִּקְתָּה', -38, 2, 200); g.restore();
    // the corner post with the round badges and the red telephone, then concrete and the standing heater
    box_(616, -230, 78, 226, 0, '#8b857b'); g.strokeStyle = '#6f6a61'; g.lineWidth = 2; g.beginPath(); g.moveTo(616, -150); g.lineTo(694, -154); g.moveTo(616, -76); g.lineTo(694, -80); g.stroke(); box_(600, -240, 18, 236, 0, '#1d1814');
    [['#d8261c', -142], ['#e0752a', -120], ['#b32a20', -76], ['#c9813a', -54], ['#a85a24', -32]].forEach(([f, q]) => { g.fillStyle = f; g.strokeStyle = '#f3e2c0'; g.lineWidth = 2; g.beginPath(); g.arc(609, q, 9, 0, PI2); g.fill(); g.stroke(); });
    box_(622, -214, 30, 62, 5, '#d8261c', O); g.fillStyle = '#f3efe2'; g.beginPath(); g.arc(640, -193, 9, 0, PI2); g.fill(); g.fillStyle = '#d8261c'; g.beginPath(); g.arc(640, -193, 4, 0, PI2); g.fill(); box_(616, -212, 9, 40, 4, '#a5170f', O); box_(630, -176, 16, 12, 2, '#a5170f');
    g.fillStyle = '#b9bec2'; g.fillRect(668, -120, 6, 116); box_(630, -140, 82, 26, 8, '#c4c9cc', O); g.fillStyle = '#5a1510'; g.fillRect(640, -135, 62, 16); g.fillStyle = '#ff5a34'; g.fillRect(640, -132, 62, 3); g.fillRect(640, -125, 62, 3);
    g.strokeStyle = '#4d7a2c'; g.lineWidth = 3; for (const [a, b, d] of [[600, -262, 80], [600, -262, 46], [600, -262, -34], [600, -262, 14]]) { g.beginPath(); g.moveTo(a, b); g.quadraticCurveTo(a + d * .5, b - 36, a + d, b + 6 + Math.abs(d) * .3); g.stroke(); } [[628, -282], [650, -276], [670, -254], [684, -236], [634, -256], [646, -240], [586, -280], [570, -262], [562, -246], [610, -286], [612, -240], [616, -222], [600, -258]].forEach(([a, b], q) => { g.save(); g.translate(a, b); g.rotate(q * 1.3); g.fillStyle = q % 3 ? '#6fae3a' : '#9ccc55'; g.beginPath(); g.moveTo(0, -9); g.quadraticCurveTo(11, -7, 0, 9); g.quadraticCurveTo(-11, -7, 0, -9); g.fill(); g.restore(); });
    // the wall of signs
    box_(694, -238, E_ - 694, 234, 0, '#7a3a1f'); g.strokeStyle = '#5b2a15'; g.lineWidth = 3; g.beginPath(); for (let q = 716; q < E_; q += 24) { g.moveTo(q, -236); g.lineTo(q, -6); } g.stroke();
    sign_.vinyl(734, -204, 26); sign_.plate(768, -228, 100, 30, '#f6f3ea', 'תושייה'); sign_.plate(876, -232, 90, 27, '#ffc928', '01-01-22'); sign_.plate(708, -170, 74, 25, '#16100b', ''); g.fillStyle = '#fff'; g.font = '700 18px Heebo,Arial,sans-serif'; g.fillText('שדות נגב', 745, -157, 66); box_(794, -190, 48, 56, 4, '#2f9fb0', O); A.food('fries', 818, -162, 40, 0); box_(850, -194, 60, 46, 4, '#c22a1f', O); A.food('burger', 880, -171, 38, 0); sign_.vinyl(940, -176, 24);
    box_(706, -138, 72, 74, 4, '#1f4fa8', '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(742, -131); g.lineTo(772, -72); g.lineTo(712, -72); g.closePath(); g.fill(); g.strokeStyle = O; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(742, -104); g.lineTo(740, -90); g.lineTo(732, -78); g.moveTo(740, -90); g.lineTo(750, -78); g.stroke(); g.fillStyle = O; g.beginPath(); g.arc(743, -111, 5, 0, PI2); g.fill(); sign_.round(938, -108, 34); sign_.diamond(862, -112, 30);
    // the floor of the deck, the tables, the edge of the canvas, the bulbs
    box_(0, -8, HUT, 13, 2, '#6d4728', O); g.strokeStyle = '#3f2814'; g.lineWidth = 2; g.beginPath(); for (let q = 40; q < HUT; q += 58) { g.moveTo(q, -7); g.lineTo(q - 8, 4); } g.stroke();
    table(300, 1); table(826, .9);
    g.beginPath(); g.moveTo(8, -4); g.lineTo(-14, -206); g.bezierCurveTo(200, -372, 340, -430, 490, -430); g.bezierCurveTo(640, -430, 780, -372, HUT + 14, -206); g.lineTo(HUT - 8, -4); g.lineJoin = 'round'; g.strokeStyle = O; g.lineWidth = 17; g.stroke(); g.strokeStyle = '#d9bd8c'; g.lineWidth = 10; g.stroke();
    g.strokeStyle = '#7d6a55'; g.lineWidth = 9; g.beginPath(); g.moveTo(150, -300); g.lineTo(716, -376); g.stroke(); g.strokeStyle = '#a8947b'; g.lineWidth = 3; g.beginPath(); g.moveTo(150, -302); g.lineTo(716, -378); g.stroke();
    [[186, -302, .75], [262, -312, .85], [474, -340, 1], [576, -354, 1.12], [690, -370, 1.25]].forEach(q => edison(...q)); g.strokeStyle = O; g.lineWidth = 2.5; g.beginPath(); g.moveTo(612, -262); g.quadraticCurveTo(740, -250, 930, -286); g.stroke(); [[704, -256, .8], [800, -264, .85], [890, -277, .9]].forEach(q => edison(...q));
  }
  /* ---- along the road: the wooden signs of הבקתה and road signs of every kind, as on its wall ---- */
  function board(X, Y, w, h, text, z, burger) {             // a rough plank, burnt at the edges
    g.save(); g.translate(X, Y); g.rotate(-.015); const a = w / 2, b = h / 2; g.beginPath(); g.moveTo(-a, -b * .6); g.lineTo(-a + 9, -b); g.quadraticCurveTo(-a * .3, -b - 4, a * .4, -b + 1); g.lineTo(a - 8, -b - 2); g.lineTo(a, -b * .5); g.quadraticCurveTo(a - 6, 0, a + 1, b * .5); g.lineTo(a - 9, b); g.quadraticCurveTo(a * .2, b + 4, -a * .4, b - 1); g.lineTo(-a + 8, b + 1); g.lineTo(-a - 1, b * .5); g.quadraticCurveTo(-a + 6, 0, -a, -b * .6); g.closePath();
    const c = g.createLinearGradient(0, -b, 0, b); c.addColorStop(0, '#a9672f'); c.addColorStop(.35, '#dda05a'); c.addColorStop(.7, '#cc8c48'); c.addColorStop(1, '#8a5124'); g.fillStyle = c; g.fill(); g.strokeStyle = '#2f1a0b'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
    g.strokeStyle = '#a5692f'; g.lineWidth = 2; g.beginPath(); for (const q of [-.5, .1, .6]) { g.moveTo(-a + 12, b * q); g.quadraticCurveTo(0, b * q + 4, a - 12, b * q - 2); } g.stroke();
    if (burger) mark(a - 34, -2, z * .82, '#1d120a'); g.fillStyle = '#1d120a'; g.font = `400 ${z}px "Secular One",Heebo,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(text, burger ? -26 : 0, 2, w - (burger ? 78 : 22)); g.restore();
  }
  const post = (X, h, wood) => { g.fillStyle = wood ? '#5d3718' : '#8d9398'; const w = wood ? 13 : 9; g.fillRect(X - w / 2, base - h, w, h - 28); g.strokeStyle = wood ? '#2f1a0b' : '#5b6166'; g.lineWidth = 2; g.strokeRect(X - w / 2, base - h, w, h - 28); };
  const disc = (X, Y, z, f, ring) => { g.beginPath(); g.arc(X, Y, z, 0, PI2); g.fillStyle = f; g.fill(); g.lineWidth = ring ? z * .24 : 3; g.strokeStyle = ring || '#fff'; if (ring) { g.beginPath(); g.arc(X, Y, z * .88, 0, PI2); } g.stroke(); };
  const warn = (X, Y, z) => { g.beginPath(); g.moveTo(X, Y - z); g.lineTo(X + z, Y + z * .78); g.lineTo(X - z, Y + z * .78); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#d8261c'; g.lineWidth = z * .26; g.stroke(); };
  const big = X => { const Y = base - 226, z = 82; g.beginPath(); g.moveTo(X, Y - z); g.lineTo(X + z, Y + z * .74); g.lineTo(X - z, Y + z * .74); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 21; g.stroke(); g.strokeStyle = '#d8261c'; g.lineWidth = 14; g.stroke(); };
  const word = (q, X, Y, z, c, w) => { g.fillStyle = c; g.font = `700 ${z}px Heebo,Arial,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.fillText(q, X, Y, w); };
  const SIGNS = [
    X => { post(X - 74, 214, 1); post(X + 74, 214, 1); board(X, base - 204, 222, 72, 'הבקתה', 54, 1); },
    X => { post(X, 200); const z = 42, Y = base - 212; g.beginPath(); for (let i = 0; i < 8; i++) { const a = PI2 * (i + .5) / 8; g.lineTo(X + Math.cos(a) * z, Y + Math.sin(a) * z); } g.closePath(); g.fillStyle = '#d8261c'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); word('עצור', X, Y + 2, 28, '#fff', 66); },
    // tractor and cow: black on white like a real road sign; big, with white gaps, so that on a phone they do not melt into a blot
    X => {
      post(X, 200); big(X); g.save(); g.translate(X - 3, base - 176); g.fillStyle = '#111';
      g.scale(.96, .96); g.fillRect(-21, -69, 34, 6); g.fillRect(-18, -65, 5, 30); g.beginPath(); g.moveTo(6, -65); g.lineTo(11, -65); g.lineTo(15, -44); g.lineTo(9, -44); g.fill();      // the cab, open
      g.beginPath(); g.moveTo(2, -45); g.lineTo(37, -43); g.quadraticCurveTo(43, -42, 43, -34); g.lineTo(43, -19); g.lineTo(-10, -13); g.lineTo(-22, -36); g.lineTo(2, -36); g.closePath(); g.fill(); g.fillRect(26, -61, 5, 19);
      g.fillStyle = '#fff'; g.fillRect(36, -37, 3, 12);
      for (const [q, r_] of [[-20, 21], [31, 12]]) { g.fillStyle = '#fff'; g.beginPath(); g.arc(q, -r_ + 2, r_ + 4, 0, PI2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(q, -r_ + 2, r_, 0, PI2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q, -r_ + 2, r_ * .52, 0, PI2); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(q, -r_ + 2, r_ * .2, 0, PI2); g.fill(); }
      g.restore();
    },
    X => { post(X, 214, 1); board(X, base - 214, 158, 48, 'תושייה', 36); board(X + 6, base - 160, 150, 44, 'שדות נגב', 30); },
    X => { post(X, 200); disc(X, base - 212, 41, '#d8261c'); g.fillStyle = '#fff'; g.fillRect(X - 27, base - 220, 54, 16); },
    X => {                                                   // a cow from the side
      post(X, 200); big(X); g.save(); g.translate(X + 1, base - 174); g.scale(1.08, 1.08); g.fillStyle = g.strokeStyle = '#111'; g.lineCap = g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-17, -42); g.quadraticCurveTo(6, -38, 27, -42); g.quadraticCurveTo(35, -41, 35, -31); g.lineTo(34, -20); g.lineTo(35, 0); g.lineTo(28.500, 0); g.lineTo(27, -15); g.lineTo(23, -17); g.quadraticCurveTo(19, -11, 14, -16); g.lineTo(-7, -16); g.lineTo(-9, 0); g.lineTo(-15.500, 0); g.lineTo(-16, -17); g.quadraticCurveTo(-21, -22, -22, -30); g.closePath(); g.fill();   // body, near legs, udder
      g.beginPath(); g.moveTo(20, -14); g.lineTo(23.500, -14); g.lineTo(24, 0); g.lineTo(18.500, 0); g.closePath(); g.moveTo(-5, -15); g.lineTo(-.5, -15); g.lineTo(0, 0); g.lineTo(-5.500, 0); g.closePath(); g.fill();                                                        // far legs
      g.beginPath(); g.moveTo(-14, -43); g.lineTo(-25, -47); g.lineTo(-32, -45); g.lineTo(-43, -31); g.quadraticCurveTo(-45, -26, -40, -25); g.lineTo(-35, -26); g.lineTo(-27, -32); g.lineTo(-19, -27); g.closePath(); g.fill();                                                 // head and neck
      g.lineWidth = 3; g.beginPath(); g.moveTo(-28, -47); g.quadraticCurveTo(-34, -51, -31, -57); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(-24, -46); g.lineTo(-17, -50); g.stroke();                                                                         // horn, ear
      g.lineWidth = 2.500; g.beginPath(); g.moveTo(34, -39); g.quadraticCurveTo(41, -34, 39, -18); g.stroke(); g.beginPath(); g.ellipse(39, -15, 2.500, 4.500, 0, 0, PI2); g.fill();                                                                                                  // tail
      g.fillStyle = '#fff'; g.beginPath(); g.arc(-32, -39, 1.900, 0, PI2); g.fill(); g.beginPath(); g.ellipse(-3, -31, 8, 5, .3, 0, PI2); g.fill(); g.beginPath(); g.ellipse(19, -32, 6.500, 4.500, -.3, 0, PI2); g.fill();                                                    // eye and two patches
      g.restore();
    },
    X => { post(X, 200); disc(X, base - 212, 41, '#fff', '#d8261c'); word('90', X, base - 210, 38, '#16100b', 56); },
    X => { post(X - 74, 214, 1); post(X + 74, 214, 1); board(X, base - 204, 222, 72, 'הבקתה', 54, 1); },
    X => { post(X, 200); sign_.round(X, base - 212, 44); },
    X => { post(X, 200); const Y = base - 214; box_(X - 37, Y - 37, 74, 74, 7, '#1f4fa8', '#fff'); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X, Y - 29); g.lineTo(X + 29, Y + 27); g.lineTo(X - 29, Y + 27); g.closePath(); g.fill(); g.strokeStyle = '#16100b'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(X, Y - 5); g.lineTo(X - 1, Y + 8); g.lineTo(X - 9, Y + 21); g.moveTo(X - 1, Y + 8); g.lineTo(X + 8, Y + 21); g.stroke(); g.fillStyle = '#16100b'; g.beginPath(); g.arc(X + 1, Y - 12, 5, 0, PI2); g.fill(); },
    X => { post(X, 200); sign_.diamond(X, base - 216, 46); },
    X => { post(X, 200); const Y = base - 206; g.beginPath(); g.moveTo(X, Y + 42); g.lineTo(X + 46, Y - 36); g.lineTo(X - 46, Y - 36); g.closePath(); g.lineJoin = 'round'; g.fillStyle = '#fff'; g.fill(); g.strokeStyle = '#d8261c'; g.lineWidth = 12; g.stroke(); },
    X => { post(X, 200); disc(X, base - 212, 41, '#1f4fa8'); g.strokeStyle = '#fff'; g.lineWidth = 9; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(X - 20, base - 212); g.lineTo(X + 20, base - 212); g.moveTo(X + 6, base - 227); g.lineTo(X + 21, base - 212); g.lineTo(X + 6, base - 197); g.stroke(); },
  ];
  function roadside() {                                     // signs along the way, and bulbs on poles at night
    const st = 820, off = dist * .8;
    if (themeOf(level).stars) { const w = 470, o = dist * .5; for (let i = Math.floor(o / w) - 1; i * w - o < W + w; i++) { const X = i * w - o; g.fillStyle = '#16100b'; g.fillRect(X - 5, base - 330, 10, 290); bulbs(X, base - 326, X + w, base - 326, 34, 6); } }
    for (let i = Math.floor(off / st) - 1; i * st - off < W + 100; i++) { const X = i * st - off + 620; if (i >= 0 && X > -130 && X < W + 130) SIGNS[i % SIGNS.length](X); }
  }
  function hay(X, Y) {
    g.fillStyle = '#8a5a14'; g.beginPath(); g.arc(X, Y - 42, 45, 0, PI2); g.fill(); g.fillStyle = '#e8b544'; g.beginPath(); g.arc(X, Y - 44, 42, 0, PI2); g.fill();
    g.strokeStyle = '#b57d1f'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 70; i++) { const a = i * .33, q = i * .53; g.lineTo(X + Math.cos(a) * q, Y - 44 + Math.sin(a) * q); } g.stroke();
  }
  function pit(X, Y) {
    g.fillStyle = '#23120a'; g.beginPath(); g.ellipse(X, Y + 17, 66, 19, 0, 0, PI2); g.fill(); g.fillStyle = '#0d0604'; g.beginPath(); g.ellipse(X, Y + 22, 54, 13, 0, 0, PI2); g.fill();
    g.fillStyle = '#ff8a1f'; g.beginPath(); g.moveTo(X + 74, Y + 12); g.lineTo(X + 88, Y - 30); g.lineTo(X + 102, Y + 12); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(X + 80, Y - 4); g.lineTo(X + 84, Y - 16); g.lineTo(X + 92, Y - 16); g.lineTo(X + 96, Y - 4); g.fill();
  }
  function tractor(X, Y, tilt) {
    g.save(); g.translate(X + TW / 2, Y); g.rotate(tilt); g.translate(-TW / 2, -68 * SC); g.scale(SC, SC);
    g.fillStyle = '#16100b'; g.fill(SHAPE);
    g.fillStyle = '#fff'; g.fill(WHITE, 'evenodd'); g.restore();
  }
  function wagon(X, Y, wy) {
    const z = 44, show = Math.min(count + load, 26); let i = 0;
    for (let r = 0; i < show; r++) { const m = Math.max(2, 5 - (r >> 1)); for (let c = 0; c < m && i < show; c++, i++) A.food('burger', X + 60 + (c - (m - 1) / 2) * 25, Y - 72 - r * 23, z, ((i * 7) % 5 - 2) * .12); }
    g.fillStyle = '#8a4b1a'; g.beginPath(); g.roundRect(X, Y - 70, 122, 42, 5); g.fill(); g.fillStyle = '#b8692a'; for (const q of [0, 1, 2]) g.fillRect(X + 4, Y - 66 + q * 13, 114, 10);
    for (const q of [30, 92]) {                             // real wheels: tread, rim and round holes. A cross looked like a close button
      g.save(); g.translate(X + q, Y - 21); g.rotate(dist / 21);
      g.fillStyle = '#16100b'; g.beginPath(); g.arc(0, 0, 19, 0, PI2); g.fill();
      g.strokeStyle = '#16100b'; g.lineWidth = 4.5; g.lineCap = 'butt'; g.beginPath(); for (let i = 0; i < 14; i++) { const a = i * PI2 / 14; g.moveTo(Math.cos(a) * 17, Math.sin(a) * 17); g.lineTo(Math.cos(a + .1) * 22, Math.sin(a + .1) * 22); } g.stroke();
      g.fillStyle = '#f0ac35'; g.beginPath(); g.arc(0, 0, 12, 0, PI2); g.fill(); g.strokeStyle = '#8d5a10'; g.lineWidth = 2; g.stroke();
      g.fillStyle = '#4a2f08'; for (let i = 0; i < 5; i++) { const a = i * PI2 / 5; g.beginPath(); g.arc(Math.cos(a) * 7.4, Math.sin(a) * 7.4, 2.1, 0, PI2); g.fill(); }
      g.beginPath(); g.arc(0, 0, 2.6, 0, PI2); g.fill(); g.restore();
    }
    g.strokeStyle = '#e9dcc3'; g.lineWidth = 5; g.beginPath(); g.moveTo(X + 122, Y - 44); g.quadraticCurveTo((X + 122 + TX + 10) / 2, (Y + wy) / 2 - 26, TX + 12, wy - 44); g.stroke();   // the rope of the logo
  }
  function scene() {
    const L = themeOf(level), P = themeOf(Math.max(1, level - 1)), u = level === 1 ? 1 : clamp(lt / 1.4), c = i => mix(P.sky[i], L.sky[i], u), both = q => (P[q] || 0) * (1 - u) + (L[q] || 0) * u;
    const sky = g.createLinearGradient(0, 0, 0, base); sky.addColorStop(0, c(0)); sky.addColorStop(.45, c(1)); sky.addColorStop(.8, c(2)); sky.addColorStop(1, c(3));
    g.fillStyle = sky; g.fillRect(0, 0, W, base + 4);
    const st_ = both('stars'); if (st_ > .02) { g.fillStyle = '#fff'; for (let i = 0; i < 46; i++) { g.globalAlpha = st_ * (.45 + .5 * Math.abs(Math.sin(i * 7 + (calm ? 0 : t * 1.5)))); g.beginPath(); g.arc((i * 197.3) % W, (i * 131.7) % (base * .72), 1.6 + i % 3, 0, PI2); g.fill(); } g.globalAlpha = 1; }
    const sx = W * .66, sy = base - Math.min(620, base * .5), r = Math.min(170, base * .16);         // the logo is the evening sun
    const glow = g.createRadialGradient(sx, sy, r * .8, sx, sy, r * 2.3); glow.addColorStop(0, L.sun + 'cc'); glow.addColorStop(1, L.sun + '00'); g.fillStyle = glow; g.beginPath(); g.arc(sx, sy, r * 2.3, 0, PI2); g.fill();
    A.logo(sx, sy, r);
    hill(.9, 40, 260, dist * .06, 170, mix(P.far, L.far, u)); hill(1.4, 30, 200, dist * .14, 105, mix(P.near, L.near, u));
    for (let i = Math.floor(dist * .14 / 170); i * 170 - dist * .14 < W + 100; i++) {                 // cypresses and a water tower
      const X = i * 170 - dist * .14 + 60, q = ((i * 37) % 7 + 7) % 7; g.fillStyle = '#1a1020b0';
      if (q === 3) { g.fillRect(X - 3, base - 235, 6, 150); g.fillRect(X + 34, base - 235, 6, 150); g.beginPath(); g.roundRect(X - 16, base - 300, 70, 70, 14); g.fill(); }
      else if (q % 2) { g.beginPath(); g.ellipse(X, base - 150, 17, 78, 0, 0, PI2); g.fill(); }
    }
    g.fillStyle = '#c98524'; g.fillRect(0, base - 58, W, 62); g.fillStyle = '#e8ac3c';               // wheat
    for (let X = -(dist * .5 % 26) - 26; X < W + 26; X += 26) { g.beginPath(); g.ellipse(X, base - 58, 9, 21, .15, 0, PI2); g.ellipse(X + 13, base - 48, 8, 19, -.15, 0, PI2); g.fill(); }
    g.fillStyle = '#7b4524'; g.fillRect(0, base - 6, W, H - base + 6); g.fillStyle = '#925632'; g.fillRect(0, base - 6, W, 12);
    g.strokeStyle = '#5d3118'; g.lineWidth = 13; g.lineCap = 'round';                                 // furrows
    for (let r_ = 0; r_ < 5; r_++) { const Y = base + 66 + r_ * 58, st = 210 + r_ * 40, v = 1 + r_ * .12; for (let X = -((dist * v + r_ * 90) % st) - st; X < W + st; X += st) { g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + st * .35, Y + 13, X + st * .7, Y); g.stroke(); } }
    const dk = both('dark'); if (dk > .01) { g.fillStyle = `rgba(8,10,34,${dk})`; g.fillRect(0, base - 82, W, H - base + 82); }
  }
  function weather() {                                      // in front of everything
    const L = themeOf(level), a = clamp(lt / 1.4);
    if (L.stars) { const X = TX + 178, Y = base - y - 66, b = g.createLinearGradient(X, 0, X + 430, 0); b.addColorStop(0, `rgba(255,240,180,${.5 * a})`); b.addColorStop(1, 'rgba(255,240,180,0)'); g.fillStyle = b; g.beginPath(); g.moveTo(X, Y - 8); g.lineTo(X + 430, Y - 80); g.lineTo(X + 430, Y + 84); g.lineTo(X, Y + 10); g.fill(); }
    if (L.rain) { g.strokeStyle = `rgba(215,232,245,${.42 * a})`; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); for (let i = 0; i < 64; i++) { const v = calm ? 0 : t, X = ((i * 173.3 - v * 420) % (W + 80) + W + 80) % (W + 80) - 20, Y = (i * 91.7 + v * (1500 + i % 5 * 90)) % (H + 60) - 40; g.moveTo(X, Y); g.lineTo(X - 11, Y + 40); } g.stroke(); }
    if (L.sand) { g.fillStyle = `rgba(222,160,80,${.17 * a})`; g.fillRect(0, 0, W, H); g.strokeStyle = `rgba(255,226,170,${.4 * a})`; g.lineWidth = 3; g.beginPath(); for (let i = 0; i < 44; i++) { const v = calm ? 0 : t, X = ((i * 211.7 - v * (900 + i % 4 * 160)) % (W + 140) + W + 140) % (W + 140) - 70, Y = 330 + (i * 67.3) % (H - 330); g.moveTo(X, Y); g.lineTo(X + 46, Y - 3); } g.stroke(); }
  }
  function sign() {                                         // "level 2" with what is new in it
    if (card <= 0 || cheer) return; const L = themeOf(level), again = level > LEVELS.length, Y = base * .5; g.globalAlpha = clamp(card * 3); g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = 'rtl'; g.lineJoin = 'round';
    g.fillStyle = '#0b0908c4'; g.beginPath(); g.roundRect(W / 2 - 300, Y - 88, 600, 176 + (extra ? 1 : 0) * 48, 30); g.fill();
    g.font = '400 66px "Secular One",Heebo,sans-serif'; g.fillStyle = '#ff8a1f'; g.fillText(`שלב ${level}: ${L.name}`, W / 2, Y - 34, 560);
    g.font = '700 36px Heebo,Arial,sans-serif'; g.fillStyle = '#fff'; g.fillText(again ? 'הכול ביחד, ומהר יותר' : L.tip, W / 2, Y + 40, 560); g.fillStyle = '#ffd23c'; if (extra) g.fillText('קיבלת לב נוסף', W / 2, Y + 94, 560); g.globalAlpha = 1;
  }
  function draw(mode) {
    view(); g.save(); g.scale(k, k); if (side > .5) { g.fillStyle = '#0b0908'; g.fillRect(0, 0, W + side * 2, H); g.translate(side, 0); g.beginPath(); g.rect(0, 0, W, H); g.clip(); } if (bump > .02 && !calm) g.translate((Math.random() - .5) * 22 * bump, (Math.random() - .5) * 22 * bump);
    scene();
    roadside(); if (SHOW_HUT && hutX > -HUT && hutX < W + 60) hut(hutX, base);
    if (mode === 'play') for (const f of flags) flag(f);
    for (const o of things) if (o.kind === 'pit') pit(o.x, base);
    for (const o of things) o.kind === 'cow' ? cow(o.x, base, t * 5 + o.m) : o.kind === 'hay' ? look('hay', o)(o.x, base) : o.kind === 'crow' ? crow(o.x, base - 215 + Math.sin(t * 4 + o.m) * 8, t * 5 + o.m)
      : o.kind === 'tall' ? look('tall', o)(o.x, base) : o.kind === 'roll' && (g.save(), g.translate(o.x, base - 44), g.rotate(o.x / 44), look('roll', o)(0, 44), g.restore());
    for (const b of burgers) if (b.kind) treat(b.x, base - b.y, b.kind); else A.food('burger', b.x, base - b.y + (calm ? 0 : Math.sin(t * 5 + b.x * .02) * 5), 62, 0);
    const wy = trail[Math.min(trail.length - 1, 9)] || 0, by = y ? 0 : calm ? 0 : Math.abs(Math.sin(dist / 26)) * 3;
    if (safe <= 0 || over || (safe * 12 | 0) % 2) { wagon(46, base - wy + 4, base - y); tractor(TX, base - y - by + 6, clamp(-vy / 5200, -.2, .2)); }
    if (!calm && mode !== 'idle') for (let i = 0; i < 3; i++) { const u = (t * 1.3 + i / 3) % 1; g.fillStyle = `rgba(255,255,255,${.35 * (1 - u)})`; g.beginPath(); g.arc(TX + 58 * SC - u * 70, base - y - 66 * SC - u * 60, 8 + u * 18, 0, PI2); g.fill(); }
    if (magnet > 0 && (magnet > 1.5 || (magnet * 8 | 0) % 2)) { g.strokeStyle = '#8fe0ff'; g.lineWidth = 5; for (let i = 0; i < 2; i++) { const v = calm ? .5 : (t * 1.4 + i / 2) % 1; g.globalAlpha = .7 * v; g.beginPath(); g.arc(TX + 95, base - y - 70, 210 - v * 110, 0, PI2); g.stroke(); } g.globalAlpha = 1; }
    weather();
    for (const f of fx) { if (f.say) { g.globalAlpha = clamp(f.l * 3); g.font = '400 60px "Secular One",Heebo,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.direction = f.say[0] === '+' ? 'ltr' : 'rtl'; g.lineJoin = 'round'; g.lineWidth = 12; g.strokeStyle = '#1a0d02'; g.strokeText(f.say, f.x, base - f.y); g.fillStyle = '#ffd23c'; g.fillText(f.say, f.x, base - f.y); g.globalAlpha = 1; } else if (f.fly) { const u = 1 - f.l / f.m; A.food('burger', f.x + (105 - f.x) * u, base - (f.y + (110 + wy - f.y) * u + Math.sin(u * Math.PI) * 90), 58, u * 4); } else A.food('burger', f.x, base - f.y, 52, f.a); }
    if (mode === 'play') {
      A.hearts(lives, 58, 205); g.textBaseline = 'middle'; g.direction = 'rtl'; sign();
      g.font = '700 28px Heebo,Arial,sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(`שלב ${level}`, W / 2, 312); g.fillStyle = '#ffffff4d'; g.beginPath(); g.roundRect(W / 2 - 80, 334, 160, 10, 5); g.fill(); g.fillStyle = '#ff8a1f'; g.beginPath(); const p_ = Math.max(10, 160 * clamp(lt / LEN)); g.roundRect(W / 2 + 80 - p_, 334, p_, 10, 5); g.fill();
      const past = flags.filter(f => f.gone && !f.me).sort((a, b) => b.score - a.score)[0];             // only whom you passed, nothing else
      if (past) { g.textAlign = 'right'; g.fillStyle = '#7fe08a'; g.font = '700 27px Heebo,Arial,sans-serif'; g.fillText(`עקפת את ${past.name}`, W - 32, 205, 235); }
      if (rivals.length && (mine || spot <= rivals.length)) {   // live; a new player sees it from the first one he passes
        const q = `מקום ${spot} מתוך ${rivals.length + 1}`, z = 1 + (calm ? 0 : .16 * Math.sin(Math.PI * moved * 2));
        g.save(); g.translate(W / 2, 384); g.scale(z, z); g.font = '800 30px Heebo,Arial,sans-serif'; g.textAlign = 'center';
        const w = g.measureText(q).width + 44; g.fillStyle = moved ? '#7fe08a' : '#ffd23c'; g.beginPath(); g.roundRect(-w / 2, -25, w, 50, 25); g.fill();
        g.fillStyle = '#1a0d02'; g.fillText(q, 0, 2); g.restore();
      }
      if (cheer) { g.globalAlpha = clamp(cheer.l * 2); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = '#1a0d02'; g.fillStyle = '#ffd23c';
        for (const [q, z, dy] of [[cheer.a, 74, 0], [cheer.b, 56, 76]]) if (q) { g.font = `400 ${z}px "Secular One",Heebo,sans-serif`; g.lineWidth = 15; g.strokeText(q, W / 2, base - 500 + dy, W - 60); g.fillText(q, W / 2, base - 500 + dy, W - 60); }
        g.globalAlpha = 1; }
    }
    g.restore();
  }
  return { begin, tick, draw, down, up, move() {}, score: () => count, setFlags: l => { flags = l.map(f => ({ ...f, x: W + 400, gone: false })); }, setRivals: (l, own) => { rivals = l || []; mine = own || 0; spot = place(); }, hint: 'נוגעים כדי לקפוץ, מחזיקים כדי לקפוץ גבוה', shape: { WHITE, SHAPE }, info: () => ({ count, lives, t, y, things, speed, level }) };
};
