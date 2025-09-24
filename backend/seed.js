// C:\ElimuKit\backend\seed.js
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function seed() {
  try {
    console.log('🌱 Starting database seeding...');

    // Clear existing data (optional, for fresh seeding)
    console.log('🧹 Clearing existing data...');
    await prisma.payment.deleteMany();
    await prisma.quizScore.deleteMany();
    await prisma.lesson.deleteMany();
    await prisma.subject.deleteMany();
    await prisma.class.deleteMany();
    await prisma.user.deleteMany();

    // Create Users
    console.log('👥 Creating users...');
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    const users = await prisma.user.createMany({
      data: [
        { 
          name: 'John Doe', 
          email: 'john@example.com', 
          password: hashedPassword, 
          role: 'student' 
        },
        { 
          name: 'Jane Teacher', 
          email: 'jane@example.com', 
          password: hashedPassword, 
          role: 'teacher' 
        },
        { 
          name: 'Admin User', 
          email: 'admin@example.com', 
          password: hashedPassword, 
          role: 'admin' 
        },
      ],
    });
    console.log(`✅ Created ${users.count} users`);

    // Create Classes
    console.log('🏫 Creating classes...');
    const classes = await prisma.class.createMany({
      data: [
        { name: 'Class 1' },
        { name: 'Class 2' },
        { name: 'Class 3' },
      ],
    });
    console.log(`✅ Created ${classes.count} classes`);

    // Get class IDs for subjects
    const class1 = await prisma.class.findFirst({ where: { name: 'Class 1' } });
    const class2 = await prisma.class.findFirst({ where: { name: 'Class 2' } });
    const class3 = await prisma.class.findFirst({ where: { name: 'Class 3' } });

    // Create Subjects
    console.log('📚 Creating subjects...');
    const subjects = await prisma.subject.createMany({
      data: [
        // Class 1 subjects
        { name: 'Mathematics', classId: class1.id },
        { name: 'Science', classId: class1.id },
        { name: 'English', classId: class1.id },
        { name: 'Kiswahili', classId: class1.id },
        
        // Class 2 subjects
        { name: 'Mathematics', classId: class2.id },
        { name: 'Science', classId: class2.id },
        { name: 'English', classId: class2.id },
        { name: 'Kiswahili', classId: class2.id },
        { name: 'Social Studies', classId: class2.id },
        
        // Class 3 subjects
        { name: 'Mathematics', classId: class3.id },
        { name: 'Science', classId: class3.id },
        { name: 'English', classId: class3.id },
        { name: 'Kiswahili', classId: class3.id },
        { name: 'Social Studies', classId: class3.id },
        { name: 'Creative Arts', classId: class3.id },
      ],
    });
    console.log(`✅ Created ${subjects.count} subjects`);

    // Create Sample Lessons
    console.log('📖 Creating lessons...');
    const mathSubject = await prisma.subject.findFirst({ 
      where: { name: 'Mathematics', classId: class1.id } 
    });
    const scienceSubject = await prisma.subject.findFirst({ 
      where: { name: 'Science', classId: class1.id } 
    });

    const lessons = await prisma.lesson.createMany({
      data: [
        // Math lessons
        { 
          title: 'Introduction to Numbers', 
          content: 'Learn about counting, number recognition, and basic number operations. We will explore numbers 1-20 and practice writing them.',
          subjectId: mathSubject.id 
        },
        { 
          title: 'Addition Basics', 
          content: 'Learn how to add single digit numbers. Practice with concrete objects and visual aids to understand addition concepts.',
          subjectId: mathSubject.id 
        },
        { 
          title: 'Subtraction Basics', 
          content: 'Understand subtraction as taking away. Use visual methods to learn subtraction of single digit numbers.',
          subjectId: mathSubject.id 
        },
        
        // Science lessons
        { 
          title: 'Our Body Parts', 
          content: 'Learn about different parts of the human body, their names, and basic functions. Explore eyes, ears, nose, mouth, and hands.',
          subjectId: scienceSubject.id 
        },
        { 
          title: 'Animals Around Us', 
          content: 'Discover different animals in our environment. Learn about domestic animals, wild animals, and their characteristics.',
          subjectId: scienceSubject.id 
        },
      ],
    });
    console.log(`✅ Created ${lessons.count} lessons`);

    // Create Sample Quiz Scores
    console.log('🎯 Creating quiz scores...');
    const student = await prisma.user.findFirst({ where: { role: 'student' } });
    const quizScores = await prisma.quizScore.createMany({
      data: [
        { userId: student.id, score: 85 },
        { userId: student.id, score: 90 },
        { userId: student.id, score: 78 },
        { userId: student.id, score: 92 },
      ],
    });
    console.log(`✅ Created ${quizScores.count} quiz scores`);

    // Create Sample Payment
    console.log('💳 Creating payment records...');
    const payment = await prisma.payment.create({
      data: {
        userId: student.id,
        amount: 500.0,
        transactionId: 'TX123456789',
        status: 'success',
      },
    });
    console.log(`✅ Created payment record`);

    console.log('🎉 Database seeded successfully!');
    console.log('\n📝 Test credentials:');
    console.log('Student: john@example.com / password123');
    console.log('Teacher: jane@example.com / password123');
    console.log('Admin: admin@example.com / password123');

  } catch (error) {
    console.error('❌ Seeding failed:', error);
    throw error;
  }
}

seed()
  .catch((e) => {
    console.error('❌ Seed script failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    console.log('🔌 Disconnected from database');
  });