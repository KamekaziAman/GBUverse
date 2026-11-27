import os
import django
from datetime import datetime, timedelta, timezone

os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'gbu_social.settings')
django.setup()

from django.contrib.auth import get_user_model
from profiles.models import Profile, Follow
from posts.models import Post, PostComment, PostLike, SavedPost
from communities.models import Community, CommunityMember
from events.models import Event, EventRegistration
from notices.models import Notice
from library.models import AcademicResource, ResourceBookmark
from marketplace.models import MarketplaceItem
from campus.models import CampusLocation
from notifications.models import Notification
from messaging.models import Conversation, ConversationParticipant, Message, MessageReaction, UserPresence

User = get_user_model()

def seed_database():
    print("Clearing old data...")
    # Optional wipe
    User.objects.all().delete()
    Community.objects.all().delete()
    Event.objects.all().delete()
    Notice.objects.all().delete()
    AcademicResource.objects.all().delete()
    MarketplaceItem.objects.all().delete()
    CampusLocation.objects.all().delete()
    Notification.objects.all().delete()
    Conversation.objects.all().delete()

    print("Creating core personas & users...")
    
    # 0. Superuser Admin
    admin_user = User.objects.create_user(
        username='admin',
        email='235ucd010@gbu.ac.in',
        role='admin',
        is_staff=True,
        is_superuser=True,
        is_email_verified=True,
    )
    admin_user.set_password('kazi2004')
    admin_user.save()

    Profile.objects.create(
        user=admin_user,
        display_name='GBUverse Admin',
        department='Administration',
        school='University Administration',
        course='System Administrator',
        academic_year='Staff',
        batch='Admin',
        avatar='https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&auto=format&fit=crop&q=80',
        bio='Official GBUverse System Administrator & Moderation Cell',
        is_verified=True,
        is_onboarded=True,
    )

    # 1. Primary User (Matches Screenshot Jane Cooper)
    jane = User.objects.create_user(
        username='jane.cooper',
        email='jane.cooper@student.gbu.ac.in',
        role='student',
        roll_number='23/BCSE/084',
        is_email_verified=True,
    )
    jane.set_password('password123')
    jane.save()

    Profile.objects.create(
        user=jane,
        display_name='Jane Cooper',
        department='Computer Science & Engineering',
        school='School of ICT',
        course='B.Tech CSE',
        academic_year='3rd Year',
        batch='Class of 2027',
        avatar='https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
        cover_image='https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
        bio='Graphic / UI Designer & Full-stack Developer',
        wallet_or_uid='0xc4c16a645...b21a',
        skills=['UI/UX Design', 'Figma', 'React', 'Tailwind CSS', 'Python', 'Brand Design'],
        interests=['Design Systems', 'Hackathons', 'Campus Photography', 'Open Source'],
        badges=[
            {'name': 'Verified Student', 'color': 'blue', 'icon': 'CheckCircle'},
            {'name': 'CSE Top Creator', 'color': 'purple', 'icon': 'Award'},
            {'name': 'Hackathon Winner 2025', 'color': 'amber', 'icon': 'Trophy'},
        ],
        posts_count=569,
        followers_count=298400,
        following_count=2070000,
        is_verified=True,
        is_onboarded=True,
    )

    # 2. Riya Sharma (Post Author from screenshot)
    riya = User.objects.create_user(
        username='riya.sharma',
        email='riya.sharma@student.gbu.ac.in',
        role='student',
        roll_number='23/BCSE/112',
        is_email_verified=True,
    )
    riya.set_password('password123')
    riya.save()

    Profile.objects.create(
        user=riya,
        display_name='Riya Sharma',
        department='Computer Science & Engineering',
        school='School of ICT',
        course='B.Tech CSE',
        academic_year='3rd Year',
        batch='Class of 2027',
        avatar='https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=300&auto=format&fit=crop&q=80',
        bio='Nature lover, amateur campus photographer & code enthusiast 📸✨',
        wallet_or_uid='0x8a92f031...c981',
        skills=['Python', 'Photography', 'Algorithms'],
        interests=['Campus Life', 'Mobile Dev', 'Music'],
        posts_count=84,
        followers_count=4320,
        following_count=320,
        is_verified=True,
        is_onboarded=True,
    )

    # 3. Amit Singh (People you may know - ECE 2nd Year)
    amit = User.objects.create_user(
        username='amit.singh',
        email='amit.singh@student.gbu.ac.in',
        role='student',
        roll_number='24/BECE/042',
        is_email_verified=True,
    )
    amit.set_password('password123')
    amit.save()

    Profile.objects.create(
        user=amit,
        display_name='Amit Singh',
        department='Electronics & Communication Engineering',
        school='School of ICT',
        course='B.Tech ECE',
        academic_year='2nd Year',
        batch='Class of 2028',
        avatar='https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=300&auto=format&fit=crop&q=80',
        bio='IoT & Embedded systems enthusiast. Robotics Society hardware lead 🤖⚡️',
        wallet_or_uid='0x3d4e8b21...9f12',
        skills=['Arduino', 'Verilog', 'IoT', 'C++'],
        interests=['Robotics', 'Chess', 'Cricket'],
        posts_count=42,
        followers_count=1240,
        following_count=410,
        is_verified=True,
        is_onboarded=True,
    )

    # 4. Kritika Verma (People you may know - B.Tech 3rd Year)
    kritika = User.objects.create_user(
        username='kritika.verma',
        email='kritika.verma@student.gbu.ac.in',
        role='student',
        roll_number='23/BCSE/058',
        is_email_verified=True,
    )
    kritika.set_password('password123')
    kritika.save()

    Profile.objects.create(
        user=kritika,
        display_name='Kritika Verma',
        department='Computer Science & Engineering',
        school='School of ICT',
        course='B.Tech CSE',
        academic_year='3rd Year',
        batch='Class of 2027',
        avatar='https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300&auto=format&fit=crop&q=80',
        bio='Competitive Programmer | Ex-Intern @ Amazon | GCC Lead',
        wallet_or_uid='0x12ef44bc...712a',
        skills=['Data Structures', 'C++', 'Dynamic Programming', 'System Design'],
        interests=['ICPC', 'Competitive Coding', 'Tech Mentorship'],
        posts_count=126,
        followers_count=3890,
        following_count=480,
        is_verified=True,
        is_onboarded=True,
    )

    # 5. Aditya Kumar (People you may know - CSE 2nd Year)
    aditya = User.objects.create_user(
        username='aditya.kumar',
        email='aditya.kumar@student.gbu.ac.in',
        role='student',
        roll_number='24/BCSE/019',
        is_email_verified=True,
    )
    aditya.set_password('password123')
    aditya.save()

    Profile.objects.create(
        user=aditya,
        display_name='Aditya Kumar',
        department='Computer Science & Engineering',
        school='School of ICT',
        course='B.Tech CSE',
        academic_year='2nd Year',
        batch='Class of 2028',
        avatar='https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=300&auto=format&fit=crop&q=80',
        bio='Open source contributor & gamer 🎮 Valorant diamond | Web3 enthusiast',
        wallet_or_uid='0x99fe2310...b634',
        skills=['TypeScript', 'Next.js', 'Go', 'Docker'],
        interests=['Gaming', 'Web3', 'Hackathons'],
        posts_count=35,
        followers_count=980,
        following_count=310,
        is_verified=True,
        is_onboarded=True,
    )

    # 6. Faculty Persona: Dr. R.K. Sharma
    faculty = User.objects.create_user(
        username='dr.rksharma',
        email='rk.sharma@faculty.gbu.ac.in',
        role='faculty',
        roll_number='FAC/SOICT/014',
        is_email_verified=True,
    )
    faculty.set_password('password123')
    faculty.save()

    Profile.objects.create(
        user=faculty,
        display_name='Dr. R.K. Sharma',
        department='Computer Science & Engineering',
        school='School of ICT',
        course='Dean / Professor',
        academic_year='Faculty Coordinator',
        batch='Faculty Member',
        avatar='https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=300&auto=format&fit=crop&q=80',
        bio='Professor of Computer Science & Dean, School of ICT. Coordinator for IEEE Student Branch GBU.',
        wallet_or_uid='0xfac01248...a812',
        skills=['Distributed Systems', 'Cloud Computing', 'Research & Patents', 'AI Ethics'],
        interests=['Academic Research', 'Student Innovation', 'Industry Partnerships'],
        badges=[
            {'name': 'Dean SOICT', 'color': 'emerald', 'icon': 'ShieldCheck'},
            {'name': 'IEEE Fellow Coordinator', 'color': 'blue', 'icon': 'Award'},
        ],
        posts_count=45,
        followers_count=18200,
        following_count=120,
        is_verified=True,
        is_onboarded=True,
    )

    # 7. Pritesh Mishra (Senior Assistant & Volunteer Coordinator)
    pritesh = User.objects.create_user(
        username='pritesh.mishra',
        email='pritesh.mishra@gbu.ac.in',
        role='staff',
        roll_number='STAFF/GBU/042',
        is_email_verified=True,
    )
    pritesh.set_password('password123')
    pritesh.save()

    Profile.objects.create(
        user=pritesh,
        display_name='Pritesh Mishra',
        department='School of ICT',
        school='School of ICT',
        course='Administration',
        academic_year='Senior Assistant',
        batch='Staff',
        avatar='https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=300&auto=format&fit=crop&q=80',
        bio='Senior Assistant @ Gautam Buddha University. UPITS 2026 Volunteer Coordinator.',
        posts_count=12,
        followers_count=2450,
        following_count=180,
        is_verified=True,
        is_onboarded=True,
    )

    # Follow relationships
    Follow.objects.create(follower=jane, following=riya)
    Follow.objects.create(follower=jane, following=amit)

    print("Creating communities...")
    c_cse = Community.objects.create(
        name='CSE Discussion',
        slug='cse-discussion',
        description='Notes, doubts, projects and syllabus discussions for Computer Science & Engineering students.',
        category='academic',
        icon='Code',
        color='blue',
        creator=jane,
        members_count=1200,
        is_verified=True,
    )
    c_placement = Community.objects.create(
        name='Placements & Internships',
        slug='placements-internships',
        description='Opportunities & updates, interview experiences, referral drives, and test preparation.',
        category='career',
        icon='Briefcase',
        color='green',
        creator=kritika,
        members_count=2100,
        is_verified=True,
    )
    c_gaming = Community.objects.create(
        name='Gaming @ GBU',
        slug='gaming-gbu',
        description='Valorant, BGMI, Minecraft, FIFA tournaments and hostel LAN parties.',
        category='gaming',
        icon='Gamepad2',
        color='purple',
        creator=aditya,
        members_count=842,
        is_verified=True,
    )
    c_sports = Community.objects.create(
        name='Sports & Fitness',
        slug='sports-fitness',
        description='Cricket, Football, Badminton, Gym routines & inter-hostel leagues.',
        category='sports',
        icon='Activity',
        color='orange',
        creator=amit,
        members_count=1300,
        is_verified=True,
    )
    c_lost_found = Community.objects.create(
        name='Lost & Found',
        slug='lost-and-found',
        description='Help each other recover lost ID cards, calculators, cycle keys, and campus belongings.',
        category='help',
        icon='Megaphone',
        color='red',
        creator=jane,
        members_count=612,
        is_verified=True,
    )
    c_hostel = Community.objects.create(
        name='Hostel Life & Mess',
        slug='hostel-life',
        description='Sant Kabir, Birsa Munda, Rani Laxmi Bai hostel discussions, mess menu reviews & late night chats.',
        category='hostel',
        icon='Home',
        color='emerald',
        creator=jane,
        members_count=980,
        is_verified=True,
    )

    # Join memberships
    CommunityMember.objects.create(community=c_cse, user=jane, role='admin')
    CommunityMember.objects.create(community=c_placement, user=jane, role='member')
    CommunityMember.objects.create(community=c_gaming, user=jane, role='member')

    print("Creating campus events (Matches Screenshot)...")
    now = datetime.now(timezone.utc)

    # Event 1: GBU Hackathon 2026
    e1 = Event.objects.create(
        title='GBU Hackathon 2026',
        slug='gbu-hackathon-2026',
        category='hackathon',
        short_desc='24H Build • Innovate • Collaborate',
        description='The flagship university annual hackathon where over 500+ students build groundbreaking software and hardware solutions over 24 continuous hours. Tracks include AI/ML, Web3, Smart Cities, HealthTech, and Open Innovation. Cash prize pool ₹2,50,000 + internship offers.',
        banner_image='https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1000&auto=format&fit=crop&q=80',
        start_date=now + timedelta(days=5, hours=3),
        end_date=now + timedelta(days=6, hours=3),
        registration_deadline=now + timedelta(days=4),
        location='Academic Block A • Auditorium',
        organizer='GBU Coding Club & IEEE',
        contact_email='codingclub@gbu.ac.in',
        created_by=faculty,
        max_spots=500,
        attendees_count=418,
        registration_open=True,
        is_featured_campus=True,
        tags=['Hackathon', 'Coding', 'Prizes', 'AI'],
        highlights=[
            '₹2,50,000 total prize pool & internship fast-tracks',
            '24-hour mentorship from alumni & industry engineers',
            'Midnight snacks, coffee bar, and official swags',
        ],
    )

    # Event 2: Machine Learning Workshop
    e2 = Event.objects.create(
        title='Machine Learning Workshop',
        slug='ml-workshop-2026',
        category='workshop',
        short_desc='Hands-on with real projects',
        description='Deep-dive workshop into PyTorch, Transformers, and LLM fine-tuning hosted by industry AI practitioners. Complete hands-on project deployed on GPU cloud instances.',
        banner_image='https://images.unsplash.com/photo-1555949963-aa79dcee981c?w=1000&auto=format&fit=crop&q=80',
        start_date=now + timedelta(days=11, hours=4),
        end_date=now + timedelta(days=11, hours=10),
        registration_deadline=now + timedelta(days=10),
        location='CSE Seminar Hall, SOICT',
        organizer='IEEE GBU Student Branch',
        contact_email='ieee@gbu.ac.in',
        created_by=faculty,
        max_spots=120,
        attendees_count=104,
        registration_open=True,
        is_featured_campus=True,
        tags=['AI/ML', 'Python', 'HandsOn'],
        highlights=[
            'Build and deploy a fine-tuned LLM pipeline',
            'Certificate of completion from IEEE GBU',
            'Open to all B.Tech, M.Tech & MCA students',
        ],
    )

    # Event 3: Euphoria 2026
    e3 = Event.objects.create(
        title='Euphoria 2026',
        slug='euphoria-2026',
        category='cultural',
        short_desc='Annual Cultural Fest',
        description='Gautam Buddha University’s biggest annual cultural spectacle. Featuring celebrity EDM night, Battle of the Bands, Fashion Walk, Street Plays, Food Carnival, and Art installations.',
        banner_image='https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=1000&auto=format&fit=crop&q=80',
        start_date=now + timedelta(days=18, hours=11),
        end_date=now + timedelta(days=20, hours=16),
        location='GBU Main Ground & Amphitheatre',
        organizer='University Cultural Council',
        contact_email='cultural@gbu.ac.in',
        created_by=pritesh,
        max_spots=5000,
        attendees_count=2340,
        registration_open=True,
        is_featured_campus=True,
        tags=['Cultural', 'LiveMusic', 'CelebrityNight', 'Dance'],
        highlights=[
            'Pro-night live concert & DJ showcase',
            '20+ inter-university cultural & art stages',
            'Campus food carnival & student bazaar',
        ],
    )

    # Event 4: Shaurya Inter-School Sports Meet (Sports)
    e4 = Event.objects.create(
        title='Shaurya Sports Championship',
        slug='shaurya-sports-championship',
        category='sports',
        short_desc='Athletics • Cricket • Football • Badminton',
        description='Annual inter-school sports tournament across GBU’s Olympic-grade outdoor stadium and indoor sports complex. Compete in cricket, football, basketball, badminton, and track events.',
        banner_image='https://images.unsplash.com/photo-1461896836934-ffe607ba8211?w=1000&auto=format&fit=crop&q=80',
        start_date=now + timedelta(days=8, hours=2),
        end_date=now + timedelta(days=10, hours=12),
        location='GBU Sports Complex & Cricket Ground',
        organizer='GBU Sports Council',
        contact_email='sports@gbu.ac.in',
        created_by=pritesh,
        max_spots=300,
        attendees_count=214,
        registration_open=True,
        is_featured_campus=False,
        tags=['Sports', 'Athletics', 'Tournament'],
        highlights=[
            'Medals, rolling trophies & sports merit certificates',
            'Team and solo categories across 7 disciplines',
        ],
    )

    # Event 5: CodeCraft & Design Clash (Competition)
    e5 = Event.objects.create(
        title='CodeCraft & UI Design Clash',
        slug='codecraft-design-clash',
        category='competition',
        short_desc='ICPC-style DSA + Live Figma Battle',
        description='Dual-track campus showdown featuring a 3-hour algorithmic programming contest and a parallel 3-hour rapid product design sprint.',
        banner_image='https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1000&auto=format&fit=crop&q=80',
        start_date=now + timedelta(days=14, hours=5),
        end_date=now + timedelta(days=14, hours=9),
        location='SOICT Innovation Lab 204',
        organizer='Drishti Design & GCC',
        contact_email='drishti@gbu.ac.in',
        created_by=faculty,
        max_spots=150,
        attendees_count=96,
        registration_open=True,
        is_featured_campus=False,
        tags=['Competition', 'DSA', 'UIUX'],
        highlights=[
            'Separate beginner & pro leaderboards',
            'Direct interview referrals for top 3 finishers',
        ],
    )

    # Event 6: Past Event (Orientation & Tech Expo)
    e6 = Event.objects.create(
        title='SOICT Autumn Tech Expo',
        slug='soict-autumn-tech-expo',
        category='workshop',
        short_desc='Student Robotics & Cloud Showcase',
        description='Past campus showcase highlighting 40+ student-built IoT, robotics, and cloud native capstone prototypes.',
        banner_image='https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1000&auto=format&fit=crop&q=80',
        start_date=now - timedelta(days=12),
        end_date=(now - timedelta(days=12)) + timedelta(hours=6),
        location='Meditation & Convention Centre',
        organizer='School of ICT',
        created_by=faculty,
        max_spots=250,
        attendees_count=228,
        registration_open=False,
        is_featured_campus=False,
        tags=['Expo', 'Robotics', 'SOICT'],
        highlights=['40+ live project booths', 'Faculty & alumni jury feedback'],
    )

    # Register Jane for Hackathon & Cultural Fest
    EventRegistration.objects.create(event=e1, user=jane, ticket_code='GBU-HACK-8419')
    EventRegistration.objects.create(event=e6, user=jane, ticket_code='GBU-EXPO-3102', status='checked_in')

    print("Creating university notices (Matches Screenshot)...")
    Notice.objects.create(
        title='Mid-Semester Examination Notice',
        category='examination',
        summary='The Mid-Semester Examinations (MSE) for Odd Semester 2026 will commence from October 28.',
        content='The Mid-Semester Examinations (MSE) for Odd Semester 2026 will commence from October 28, 2026 for all undergraduate, postgraduate, and doctoral programs across SOICT, SOM, SOB, and SOBT. Students must ensure 75% minimum attendance to receive admit cards. The comprehensive schedule is accessible in the Examination portal.',
        is_official=True,
        issued_by='Controller of Examinations',
        target_departments='All Schools & Departments',
        importance='high',
    )
    Notice.objects.create(
        title='Library Timing Update',
        category='library',
        summary='Central Library will remain open from 8:00 AM to 10:00 PM during examination period.',
        content='In view of the upcoming Mid-Semester Examinations, the Central Bodhisattva Dr. B.R. Ambedkar Library will operate extended hours from 8:00 AM to 10:00 PM daily (including Saturdays and Sundays) effective immediately. High-speed Wi-Fi and air-conditioned silent study reading pods are accessible to all registered students.',
        is_official=True,
        issued_by='Chief Librarian Office',
        target_departments='All University Students',
        importance='normal',
    )
    Notice.objects.create(
        title='Hostel Allotment Results',
        category='hostel',
        summary='Hostel allotment results for newly admitted students are now available on the portal.',
        content='Hostel allotment results for newly admitted 1st year and lateral entry students have been finalized. Students can view room allocations for Sant Kabir (Boys) and Rani Laxmi Bai (Girls) hostels on the student ERP portal. Possessions begin this Friday.',
        is_official=True,
        issued_by='Chief Warden Office',
        target_departments='Hostel Residents',
        importance='normal',
    )
    Notice.objects.create(
        title='Campus Placement Drive: Google & Microsoft',
        category='academic',
        summary='Eligible 7th semester B.Tech CSE/ECE students must register before Oct 15.',
        content='Corporate Resource Center (CRC) announces campus recruitment drive for Software Engineer roles with stipend ₹1.2L/month and CTC 28-44 LPA. Shortlisted students must attend coding rounds in the Virtual Computing Lab.',
        is_official=True,
        issued_by='Training & Placement Cell',
        target_departments='SOICT (CSE & ECE)',
        importance='urgent',
    )

    print("Creating social feed posts (Matches Screenshot)...")
    # Post 0: UPITS 2026 Volunteer Coordinator post (Matches user screenshot)
    p0 = Post.objects.create(
        author=pritesh,
        content='Honored to serve as the Volunteer Coordinator from Gautam Buddha University at the UP International Trade Show (UPITS) 2026, held at India Expo Mart, Greater Noida. Proud to witness our energetic student volunteer brigade leading protocol, international delegations, and exhibition management with supreme excellence! 🎓🇮🇳✨ #GBU #UPITS2026 #GreaterNoida #CampusLeadership #Volunteers',
        images=[
            'https://images.unsplash.com/photo-1540575467063-178a50c2df87?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1511578314322-379afb476865?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1529156069898-49953e39b3ac?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1528605248644-14dd04022da1?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1577495508048-b635879837f1?w=1200&auto=format&fit=crop&q=80',
        ],
        tags=['#GBU', '#UPITS2026', '#GreaterNoida', '#Volunteers'],
        community=c_cse,
        likes_count=66,
        comments_count=8,
        shares_count=3,
        saves_count=14,
    )
    PostComment.objects.create(post=p0, user=jane, content='Great leadership Pritesh sir! Proud moment for GBU 👏')
    PostComment.objects.create(post=p0, user=riya, content='The volunteer team managed the crowd and international delegates brilliantly! 🌟')
    PostComment.objects.create(post=p0, user=amit, content='Loved being part of the logistics & protocol desk! 🇮🇳')
    PostLike.objects.create(post=p0, user=jane)
    PostLike.objects.create(post=p0, user=amit)

    # Post 1 (The hero sunset post)
    p1 = Post.objects.create(
        author=riya,
        content='This campus hits different at sunset 🌅 Grateful for these little moments 💛 #GBU #CampusLife #Sunset #CSE',
        images=[
            'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1562774053-701939374585?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1519452635265-7b1fbfd1e4e0?w=1200&auto=format&fit=crop&q=80',
        ],
        tags=['#GBU', '#CampusLife', '#Sunset', '#CSE'],
        community=c_cse,
        likes_count=432,
        comments_count=18,
        shares_count=45,
        saves_count=78,
    )
    # Add comments from screenshot
    PostComment.objects.create(post=p1, user=jane, content='Beautiful clicks! 😍')
    PostComment.objects.create(post=p1, user=amit, content='Miss this place already ❤️')
    PostComment.objects.create(post=p1, user=kritika, content='The golden hour reflection on SOICT block is insane 🔥')
    PostLike.objects.create(post=p1, user=jane)
    SavedPost.objects.create(post=p1, user=jane)

    # Post 2: Poll Post
    Post.objects.create(
        author=kritika,
        content='Hey developers! GCC is putting together the curriculum for our upcoming winter tech sprint. Which technology stack should we prioritize for the November workshops? 🚀 #WebDev #AI #CodingClub',
        poll_question='Which tech stack should GCC focus on next?',
        poll_options=[
            {'id': 1, 'text': 'React & Next.js Fullstack', 'votes': 142, 'voters': []},
            {'id': 2, 'text': 'Python, PyTorch & LLMs', 'votes': 185, 'voters': []},
            {'id': 3, 'text': 'Rust & Systems Architecture', 'votes': 68, 'voters': []},
            {'id': 4, 'text': 'Go & Cloud Microservices', 'votes': 92, 'voters': []},
        ],
        tags=['#WebDev', '#AI', '#CodingClub', '#Workshop'],
        community=c_cse,
        likes_count=189,
        comments_count=24,
        shares_count=32,
    )

    # Post 3: Amit IoT Project Showcase
    Post.objects.create(
        author=amit,
        content='Super excited to share our team’s latest hardware deployment: An automated solar-powered environmental monitor installed in the SOICT quadrangle! Tracks temperature, air quality (AQI), and ambient decibel levels. Live telemetry is being streamed to an open dashboard 📡⚡️ Huge shoutout to IEEE GBU for the sponsorship! #HardwareHacks #GBUverse #ECE #Robotics',
        images=[
            'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
            'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=1200&auto=format&fit=crop&q=80'
        ],
        tags=['#HardwareHacks', '#GBUverse', '#ECE', '#Robotics'],
        community=c_sports,
        likes_count=276,
        comments_count=31,
        shares_count=19,
    )

    print("Creating online library resources...")
    r1 = AcademicResource.objects.create(
        title='Design & Analysis of Algorithms Complete Lecture Notes',
        resource_type='notes',
        department='Computer Science & Engineering',
        course='B.Tech CSE',
        year_semester='3rd Year (Sem 5)',
        subject='Design & Analysis of Algorithms',
        subject_code='CS-301',
        description='Comprehensive handwritten notes covering Asymptotic Notations, Divide & Conquer, Dynamic Programming, Greedy Algorithms, Graph Algorithms (Dijkstra, Bellman-Ford, Floyd-Warshall), and NP-Completeness. Curated by top semester scorers.',
        file_url='https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_size='4.2 MB',
        file_format='PDF',
        uploaded_by=jane,
        downloads_count=342,
        upvotes_count=89,
        bookmarks_count=45,
        is_verified=True,
    )
    ResourceBookmark.objects.create(resource=r1, user=jane)

    AcademicResource.objects.create(
        title='Previous 5 Years Question Papers: Theory of Computation & Automata',
        resource_type='pyq',
        department='Computer Science & Engineering',
        course='B.Tech CSE',
        year_semester='3rd Year (Sem 5)',
        subject='Theory of Computation',
        subject_code='CS-303',
        description='Compiled mid-semester and end-semester university question papers from 2021 to 2025 with step-by-step solutions for DFA/NFA minimization and Turing machine designs.',
        file_url='https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_size='5.8 MB',
        file_format='PDF',
        uploaded_by=kritika,
        downloads_count=418,
        upvotes_count=112,
        bookmarks_count=67,
        is_verified=True,
    )

    AcademicResource.objects.create(
        title='Operating Systems (CS-302) Concept Maps & Process Synchronization Labs',
        resource_type='notes',
        department='Computer Science & Engineering',
        course='B.Tech CSE',
        year_semester='3rd Year (Sem 5)',
        subject='Operating Systems',
        subject_code='CS-302',
        description='Summarized cheat sheets for Peterson’s Algorithm, Semaphores, Deadlock Avoidance (Banker’s Algorithm), and Virtual Memory Page Replacement Algorithms.',
        file_url='https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
        file_size='3.1 MB',
        file_format='PDF',
        uploaded_by=aditya,
        downloads_count=287,
        upvotes_count=64,
        bookmarks_count=32,
        is_verified=True,
    )

    print("Creating campus marketplace items...")
    MarketplaceItem.objects.create(
        seller=amit,
        title='Hero Sprint Pro 21-Speed Mountain Bike',
        category='cycles',
        price=3600.00,
        condition='good',
        description='Dual disc brakes, front suspension, smooth Shimano gear shifting. Great for commuting between Sant Kabir hostel and SOICT academic block. Free cable lock included!',
        images=['https://images.unsplash.com/photo-1485965120184-e220f721d03e?w=800&auto=format&fit=crop&q=80'],
        location_on_campus='Sant Kabir Hostel Parking / SOICT',
        views_count=88,
    )
    MarketplaceItem.objects.create(
        seller=jane,
        title='Casio fx-991EX Classwiz Scientific Calculator',
        category='calculators',
        price=750.00,
        condition='like_new',
        description='Authentic natural textbook display scientific calculator. Used for only one semester in Mathematics III. Works flawlessly with fresh solar cell and battery.',
        images=['https://images.unsplash.com/photo-1594980596870-8aa52a78d8cd?w=800&auto=format&fit=crop&q=80'],
        location_on_campus='Academic Block / Central Library',
        views_count=142,
    )
    MarketplaceItem.objects.create(
        seller=kritika,
        title='Introduction to Algorithms (CLRS) 4th Edition',
        category='books',
        price=850.00,
        condition='like_new',
        description='Essential standard textbook for CSE data structures and algorithms. Clean pages, no highlights, pristine hardcover condition.',
        images=['https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=800&auto=format&fit=crop&q=80'],
        location_on_campus='Rani Laxmi Bai Hostel / Central Library',
        views_count=110,
    )
    MarketplaceItem.objects.create(
        seller=aditya,
        title='Ergonomic Wooden Study Desk with Bookshelf',
        category='furniture',
        price=1200.00,
        condition='good',
        description='Sturdy wooden desk with dual lower shelves and keyboard tray. Perfect fit for hostel single/double rooms. Pickup from Sant Kabir.',
        images=['https://images.unsplash.com/photo-1518455027359-f3f8164ba6bd?w=800&auto=format&fit=crop&q=80'],
        location_on_campus='Sant Kabir Hostel, 2nd Floor',
        views_count=65,
    )

    print("Creating campus locations for interactive map...")
    CampusLocation.objects.create(
        name='School of ICT (Academic Block)',
        category='academic',
        description='Houses Computer Science, Electronics & Communication, AI & Data Science departments, high-performance computing labs, and seminar halls.',
        image='https://images.unsplash.com/photo-1562774053-701939374585?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 42, 'y': 38},
        facilities=['High Performance Labs', 'Seminar Halls', 'Smart Classrooms', 'Wi-Fi 6', 'Faculty Chambers'],
        timings='8:00 AM - 6:00 PM',
        popular_for='CSE & ECE Labs, Hackathons, Technical Workshops',
        building_code='SOICT-01',
    )
    CampusLocation.objects.create(
        name='Central Bodhisattva Dr. B.R. Ambedkar Library',
        category='library',
        description='Iconic multi-story architectural centerpiece with over 200,000+ volumes, automated RFID kiosk, digital journal databases, and 24/7 air-conditioned reading halls.',
        image='https://images.unsplash.com/photo-1521587760476-6c12a4b040da?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 52, 'y': 48},
        facilities=['Air Conditioned', 'RFID Kiosks', 'Digital Research Lab', 'Café', 'Silent Reading Pods'],
        timings='8:00 AM - 10:00 PM (Exam extended)',
        popular_for='Silent Study, Research Papers, Book Lending',
        building_code='LIB-CENTRAL',
    )
    CampusLocation.objects.create(
        name='Mahatma Jyotiba Phule Dhyan Kendra',
        category='meditation',
        description='World-renowned architectural marvel and meditation dome capable of seating over 2,000 people in silent contemplation and mindfulness.',
        image='https://images.unsplash.com/photo-1545205597-3d9d02c29597?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 32, 'y': 55},
        facilities=['Silent Meditation Zone', 'Gardens', 'Reflecting Pools', 'Acoustic Dome'],
        timings='6:00 AM - 8:00 PM',
        popular_for='Meditation, Peaceful Walks, Photography',
        building_code='DHYAN-KENDRA',
    )
    CampusLocation.objects.create(
        name='Indoor Stadium & Gymnasium',
        category='sports',
        description='Olympic-standard indoor sports facility with wooden badminton courts, table tennis arena, basketball court, and modern fitness gym.',
        image='https://images.unsplash.com/photo-1534438327276-14e5300c3a48?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 68, 'y': 32},
        facilities=['Badminton Courts', 'Modern Gym', 'Basketball Arena', 'Locker Rooms', 'Medical Aid'],
        timings='6:00 AM - 9:00 PM',
        popular_for='Badminton Tournaments, Weight Training, Sports Meets',
        building_code='SPORTS-COMPLEX',
    )
    CampusLocation.objects.create(
        name='Central Cafeteria & Food Court',
        category='food',
        description='Vibrant student hub featuring multi-cuisine dining options, coffee counters, ice cream parlors, and outdoor shaded seating.',
        image='https://images.unsplash.com/photo-1554118811-1e0d58224f24?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 48, 'y': 62},
        facilities=['Multi-cuisine', 'Outdoor Seating', 'Juice Bar', 'Evening Snacks'],
        timings='8:00 AM - 11:30 PM',
        popular_for='Student Hangouts, Late Evening Tea, Club Meetings',
        building_code='FOOD-COURT',
    )
    CampusLocation.objects.create(
        name='Sant Kabir Hostel (Boys)',
        category='hostel',
        description='Spacious residential block with single & double occupancy rooms, high-speed Wi-Fi, badminton quadrangle, common room, and dining mess.',
        image='https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 25, 'y': 28},
        facilities=['Mess Dining', 'Wi-Fi', 'Sports Quad', 'Common TV Room', '24/7 Security'],
        timings='24 Hours',
        popular_for='Senior Boys Residence',
        building_code='HOSTEL-SKB',
    )
    CampusLocation.objects.create(
        name='Rani Laxmi Bai Hostel (Girls)',
        category='hostel',
        description='Well-appointed residential quarters featuring landscaped gardens, indoor games lounge, laundry kiosks, and 24/7 biometric security.',
        image='https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&auto=format&fit=crop&q=80',
        coordinates={'x': 75, 'y': 65},
        facilities=['Biometric Gate', 'Mess Dining', 'Gym Room', 'Reading Lounge'],
        timings='24 Hours',
        popular_for='Girls Residence',
        building_code='HOSTEL-RLB',
    )

    print("Creating notifications...")
    Notification.objects.create(
        recipient=jane,
        sender=riya,
        notification_type='like',
        title='Liked your post',
        message='riya.sharma liked your design showcase post',
        is_read=False,
    )
    Notification.objects.create(
        recipient=jane,
        sender=amit,
        notification_type='comment',
        title='New comment',
        message='amit.singh commented: "Beautiful clicks! 😍"',
        is_read=False,
    )
    Notification.objects.create(
        recipient=jane,
        notification_type='notice',
        title='Official Notice: Mid-Semester Exams',
        message='MSE schedules published for Odd Semester 2026',
        is_read=False,
    )
    Notification.objects.create(
        recipient=jane,
        notification_type='event',
        title='Event Reminder',
        message='GBU Hackathon 2026 starts in 5 days! Check your team registration.',
        is_read=True,
    )

    print("Creating campus messaging conversations...")
    now = datetime.now(timezone.utc)
    for u in [admin_user, jane, riya, amit, kritika, aditya, faculty, pritesh]:
        UserPresence.objects.get_or_create(
            user=u,
            defaults={'is_online': False, 'last_seen_at': now - timedelta(minutes=15)},
        )

    # 1. DM: Jane <-> Riya (with 1 unread message for Jane)
    dm_riya = Conversation.objects.create(
        conversation_type=Conversation.TYPE_DIRECT,
        direct_key=Conversation.make_direct_key(jane.id, riya.id),
        created_by=riya,
    )
    m1 = Message.objects.create(
        conversation=dm_riya,
        sender=riya,
        content='Hey Jane! Did you check the new MSE syllabus update from SOICT?',
    )
    m2 = Message.objects.create(
        conversation=dm_riya,
        sender=jane,
        content='Yes, just saw the notice! Dynamic programming and Turing machines are included.',
        reply_to=m1,
    )
    m3 = Message.objects.create(
        conversation=dm_riya,
        sender=riya,
        content="Let's meet at the Central Library around 5 PM for the algorithms revision!",
    )
    MessageReaction.objects.create(message=m2, user=riya, emoji='👍')
    ConversationParticipant.objects.create(
        conversation=dm_riya, user=jane, role='member',
        last_read_message=m2, last_read_at=now - timedelta(minutes=20), last_delivered_at=now - timedelta(minutes=5),
    )
    ConversationParticipant.objects.create(
        conversation=dm_riya, user=riya, role='member',
        last_read_message=m3, last_read_at=now - timedelta(minutes=5), last_delivered_at=now - timedelta(minutes=5),
    )
    dm_riya.last_message_at = m3.created_at
    dm_riya.last_message_preview = m3.content
    dm_riya.last_message_sender = riya
    dm_riya.save()

    Notification.objects.create(
        recipient=jane,
        sender=riya,
        notification_type='message',
        title='New message from Riya Sharma',
        message=m3.content,
        link_url=f'/messages?c={dm_riya.id}',
        is_read=False,
    )

    # 2. DM: Jane <-> Amit
    dm_amit = Conversation.objects.create(
        conversation_type=Conversation.TYPE_DIRECT,
        direct_key=Conversation.make_direct_key(jane.id, amit.id),
        created_by=amit,
    )
    am1 = Message.objects.create(
        conversation=dm_amit,
        sender=amit,
        content='Hey Jane, are you heading to the IEEE Robotics demo near Sant Kabir?',
    )
    ConversationParticipant.objects.create(
        conversation=dm_amit, user=jane, role='member',
        last_read_message=am1, last_read_at=now - timedelta(hours=1), last_delivered_at=now - timedelta(hours=1),
    )
    ConversationParticipant.objects.create(
        conversation=dm_amit, user=amit, role='member',
        last_read_message=am1, last_read_at=now - timedelta(hours=1), last_delivered_at=now - timedelta(hours=1),
    )
    dm_amit.last_message_at = am1.created_at
    dm_amit.last_message_preview = am1.content
    dm_amit.last_message_sender = amit
    dm_amit.save()

    # 3. Group: GBU Coding Club (GCC Core Team)
    gcc_group = Conversation.objects.create(
        conversation_type=Conversation.TYPE_GROUP,
        title='GBU Coding Club (GCC Core Team)',
        description='Official coordination channel for GBU Hackathon 2026 & weekly CP contests.',
        avatar='https://images.unsplash.com/photo-1555066931-4365d14bab8c?w=200&auto=format&fit=crop&q=80',
        created_by=kritika,
    )
    gm1 = Message.objects.create(
        conversation=gcc_group,
        sender=kritika,
        message_type=Message.TYPE_SYSTEM,
        content='Kritika Verma created group "GBU Coding Club (GCC Core Team)"',
    )
    gm2 = Message.objects.create(
        conversation=gcc_group,
        sender=kritika,
        content='Hackathon server endpoints are live for testing! Drop any bugs here.',
    )
    gm3 = Message.objects.create(
        conversation=gcc_group,
        sender=aditya,
        content='Awesome! Pushing the frontend dashboard PR shortly.',
    )
    ConversationParticipant.objects.create(conversation=gcc_group, user=kritika, role='owner', last_read_message=gm3, last_read_at=now, last_delivered_at=now)
    ConversationParticipant.objects.create(conversation=gcc_group, user=jane, role='admin', last_read_message=gm2, last_read_at=now - timedelta(hours=2), last_delivered_at=now)
    ConversationParticipant.objects.create(conversation=gcc_group, user=aditya, role='member', last_read_message=gm3, last_read_at=now, last_delivered_at=now)
    ConversationParticipant.objects.create(conversation=gcc_group, user=riya, role='member', last_read_message=gm2, last_read_at=now - timedelta(hours=1), last_delivered_at=now)
    gcc_group.last_message_at = gm3.created_at
    gcc_group.last_message_preview = gm3.content
    gcc_group.last_message_sender = aditya
    gcc_group.save()

    print("Database seeding completed successfully!")

if __name__ == '__main__':
    seed_database()
