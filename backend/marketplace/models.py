from django.db import models
from django.conf import settings

class MarketplaceItem(models.Model):
    CATEGORY_CHOICES = [
        ('cycles', 'Cycles & Campus Mobility'),
        ('electronics', 'Electronics & Gadgets'),
        ('books', 'Engineering & Course Books'),
        ('calculators', 'Scientific Calculators'),
        ('hostel', 'Hostel Essentials & Mattresses'),
        ('furniture', 'Study Desks & Chairs'),
        ('sports', 'Sports & Gym Gear'),
    ]

    CONDITION_CHOICES = [
        ('like_new', 'Like New (Mint)'),
        ('good', 'Good Condition'),
        ('fair', 'Fair / Decent'),
    ]

    seller = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='marketplace_items')
    title = models.CharField(max_length=200)
    category = models.CharField(max_length=50, choices=CATEGORY_CHOICES, default='books')
    price = models.DecimalField(max_digits=10, decimal_places=2)
    condition = models.CharField(max_length=30, choices=CONDITION_CHOICES, default='good')
    description = models.TextField()
    images = models.JSONField(default=list, blank=True)
    location_on_campus = models.CharField(max_length=150, default='Sant Kabir Hostel / Academic Block')
    is_sold = models.BooleanField(default=False)
    views_count = models.PositiveIntegerField(default=24)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.title} - ₹{self.price}"
