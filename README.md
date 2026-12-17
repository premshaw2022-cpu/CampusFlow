# CampusFlow Database (MongoDB 7)

MongoDB runs in a Docker container via Colima (`colima-campusflow` profile on Apple Silicon).

## Commands
- Start container (if stopped):
  ```bash
  docker start campusflow-mongo
  ```
- Seed / reset realistic MCA-A & MCA-B sample data:
  ```bash
  cd ../backend && node src/scripts/seed.js --reset
  ```

## Sample Dataset Included
- **Administrator:** `admin@campusflow.edu` / `Admin@123`
- **4 Faculty Members:** Dr. Ananya Sharma, Prof. Rajesh Verma, Dr. Meera Iyer, Prof. Vikram Kulkarni
- **6 Subject Allocations:** `MCA101`–`MCA104` (Theory, 3 hrs/wk) and `MCA105`–`MCA106` (Lab, 2 hrs/wk)
- **2 Classrooms:** `LH-301` (Lecture, cap 65) and `CS-LAB-1` (Lab, cap 55)
- **2 Student Groups:** `MCA-A` (48 students) and `MCA-B` (45 students)
