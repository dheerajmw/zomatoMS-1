import streamlit as st
import pandas as pd
import requests
import json
import plotly.express as px
import plotly.graph_objects as go
from datetime import datetime
import os

# Page configuration
st.set_page_config(
    page_title="🍽 Zomato MS - AI Restaurant Recommendation System",
    page_icon="🍴",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom CSS
st.markdown("""
<style>
    .main-header {
        background: linear-gradient(90deg, #FF6B6B, #4ECDC4);
        padding: 2rem;
        border-radius: 10px;
        text-align: center;
        color: white;
        margin-bottom: 2rem;
    }
    .metric-card {
        background: white;
        padding: 1.5rem;
        border-radius: 10px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        margin-bottom: 1rem;
    }
    .recommendation-card {
        background: white;
        padding: 1.5rem;
        border-radius: 10px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        margin-bottom: 1rem;
        border-left: 4px solid #4ECDC4;
    }
    .stSelectbox > div > div {
        background-color: #f0f2f6;
    }
</style>
""", unsafe_allow_html=True)

# Load restaurant data
@st.cache_data(ttl=300)
def load_restaurant_data():
    try:
        # Try to load from CSV
        df = pd.read_csv('data/zomato_restaurants.csv')
        st.success("✅ Successfully loaded restaurant data from CSV")
        return df
    except FileNotFoundError:
        try:
            # Fallback to sample JSON
            with open('data/zomato_sample.json', 'r') as f:
                data = json.load(f)
                df = pd.DataFrame(data)
                st.warning("⚠️ Using sample data (100 restaurants) - CSV not found")
                return df
        except FileNotFoundError:
            st.error("❌ No restaurant data found. Please ensure data files are in the 'data' directory.")
            return pd.DataFrame()
    except Exception as e:
        st.error(f"❌ Error loading restaurant data: {str(e)}")
        return pd.DataFrame()

# Load data
restaurant_df = load_restaurant_data()

def main():
    # Header
    st.markdown('<div class="main-header">')
    st.markdown('<h1>🍽 Zomato MS - AI Restaurant Recommendation System</h1>')
    st.markdown('<p>🤖 Powered by AI | 📊 Real-time Analytics | 🗺️ Smart Recommendations</p>')
    st.markdown('</div>')

    # Sidebar for user inputs
    st.sidebar.header("🎯 User Preferences")
    
    # Location input
    location = st.sidebar.selectbox(
        "📍 Select Location",
        options=['All Locations'] + sorted(restaurant_df['location'].unique().tolist()) if not restaurant_df.empty else ['All Locations'],
        index=0
    )
    
    # Budget input
    budget_options = ['All Budgets', 'Low (≤₹300)', 'Medium (₹300-700)', 'High (₹700-1200)', 'Premium (>₹1200)']
    budget_range = st.sidebar.selectbox("💰 Budget Range", options=budget_options, index=0)
    
    # Rating input
    rating = st.sidebar.slider("⭐ Minimum Rating", min_value=1.0, max_value=5.0, value=4.0, step=0.1)
    
    # Cuisine input
    cuisine_options = ['All Cuisines'] + sorted(restaurant_df['cuisines'].dropna().unique().tolist()) if not restaurant_df.empty else ['All Cuisines']
    selected_cuisine = st.sidebar.selectbox("🍽 Cuisine Type", options=cuisine_options, index=0)
    
    # Additional preferences
    family_friendly = st.sidebar.checkbox("👨‍👩‍👧‍👦 Family Friendly", value=True)
    online_ordering = st.sidebar.checkbox("📱 Online Ordering Available", value=True)
    table_booking = st.sidebar.checkbox("🪑 Table Booking Available", value=True)
    
    # Apply filters
    filtered_df = restaurant_df.copy()
    
    if location != 'All Locations':
        filtered_df = filtered_df[
            filtered_df['location'].str.contains(location, case=False, na=False) |
            filtered_df['listed_in(city)'].str.contains(location, case=False, na=False)
        ]
    
    if budget_range != 'All Budgets':
        if budget_range == 'Low (≤₹300)':
            filtered_df = filtered_df[
                filtered_df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int) <= 300
            ]
        elif budget_range == 'Medium (₹300-700)':
            filtered_df = filtered_df[
                (filtered_df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int) > 300) &
                (filtered_df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int) <= 700)
            ]
        elif budget_range == 'High (₹700-1200)':
            filtered_df = filtered_df[
                (filtered_df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int) > 700) &
                (filtered_df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int) <= 1200)
            ]
        elif budget_range == 'Premium (>₹1200)':
            filtered_df = filtered_df[
                filtered_df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int) > 1200
            ]
    
    if selected_cuisine != 'All Cuisines':
        filtered_df = filtered_df[
            filtered_df['cuisines'].str.contains(selected_cuisine, case=False, na=False)
        ]
    
    # Rating filter
    filtered_df = filtered_df[
        filtered_df['rate'].str.extract(r'(\d+\.?\d*)').astype(float) >= rating
    ]
    
    # Additional filters
    if family_friendly:
        filtered_df = filtered_df[
            filtered_df['rest_type'].str.contains('Casual', case=False, na=False)
        ]
    
    if online_ordering:
        filtered_df = filtered_df[
            filtered_df['online_order'] == 'Yes'
        ]
    
    if table_booking:
        filtered_df = filtered_df[
            filtered_df['book_table'] == 'Yes'
        ]
    
    # Main content area
    col1, col2 = st.columns([2, 1])
    
    with col1:
        # Metrics Dashboard
        st.markdown('<div class="metric-card">')
        st.markdown("### 📊 System Metrics")
        
        total_restaurants = len(restaurant_df)
        filtered_count = len(filtered_df)
        match_rate = (filtered_count / total_restaurants * 100) if total_restaurants > 0 else 0
        
        col1_1, col1_2, col1_3 = st.columns(3)
        
        with col1_1:
            st.metric("🍽 Total Restaurants", total_restaurants, delta=None)
        
        with col1_2:
            st.metric("🎯 Filtered Results", filtered_count, delta=None)
        
        with col1_3:
            st.metric("📈 Match Rate", f"{match_rate:.1f}%", delta=None)
        
        st.markdown('</div>')
        
        # Data Quality Metrics
        st.markdown('<div class="metric-card">')
        st.markdown("### 📈 Data Quality")
        
        # Calculate data quality metrics
        missing_ratings = restaurant_df['rate'].isna().sum()
        missing_costs = restaurant_df['approx_cost(for two people)'].isna().sum()
        missing_locations = restaurant_df['location'].isna().sum()
        duplicate_names = restaurant_df['name'].duplicated().sum()
        
        col1_1, col1_2 = st.columns(2)
        
        with col1_1:
            st.metric("❌ Missing Ratings", missing_ratings, delta=None)
        
        with col1_2:
            st.metric("❌ Missing Costs", missing_costs, delta=None)
        
        col1_3, col1_4 = st.columns(2)
        
        with col1_3:
            st.metric("❌ Missing Locations", missing_locations, delta=None)
        
        with col1_4:
            st.metric("🔄 Duplicate Names", duplicate_names, delta=None)
        
        st.markdown('</div>')
    
    with col2:
        # Recommendation Engine
        st.markdown('<div class="metric-card">')
        st.markdown("### 🤖 AI Recommendation Engine")
        
        # AI Processing Status
        ai_status = st.selectbox(
            "🧠 AI Processing Mode",
            ["Real-time Processing", "Batch Processing", "Manual Override"],
            index=0
        )
        
        if ai_status == "Real-time Processing":
            st.success("🟢 AI Engine: Real-time Processing Active")
        elif ai_status == "Batch Processing":
            st.info("🟡 AI Engine: Batch Processing Mode")
        else:
            st.warning("🟠 AI Engine: Manual Override Mode")
        
        # Generate recommendations button
        if st.button("🎯 Generate AI Recommendations", type="primary", use_container_width=True):
            with st.spinner("🤖 AI is analyzing restaurants..."):
                recommendations = generate_ai_recommendations(filtered_df, {
                    'location': location,
                    'budget_range': budget_range,
                    'rating': rating,
                    'cuisine': selected_cuisine,
                    'family_friendly': family_friendly,
                    'online_ordering': online_ordering,
                    'table_booking': table_booking
                })
            
            st.session_state.recommendations = recommendations
            st.success(f"✅ Generated {len(recommendations)} AI recommendations!")
        
        st.markdown('</div>')
    
    # Display recommendations
    if 'recommendations' in st.session_state and st.session_state.recommendations:
        st.markdown('<div class="recommendation-card">')
        st.markdown("### 🏆 AI-Powered Restaurant Recommendations")
        
        for i, rec in enumerate(st.session_state.recommendations[:10], 1):
            with st.expander(f"🏆 Recommendation #{i}: {rec['restaurant_name']}", expanded=False):
                col2_1, col2_2 = st.columns([3, 2])
                
                with col2_1:
                    st.write(f"**⭐ Rating:** {rec['rating']}/5 ({rec['votes']} reviews)")
                    st.write(f"**💰 Cost:** {rec['cost_for_two']}")
                    st.write(f"**📍 Location:** {rec['location']}")
                    st.write(f"**🍽 Cuisine:** {rec['cuisine']}")
                    st.write(f"**📞 Phone:** {rec['phone']}")
                
                with col2_2:
                    st.write(f"**🛒 Online Order:** {'✅ Available' if rec['online_ordering'] else '❌ Not Available'}")
                    st.write(f"**🪑 Table Booking:** {'✅ Available' if rec['table_booking'] else '❌ Not Available'}")
                    st.write(f"**🍽 Type:** {rec['restaurant_type']}")
                    st.write(f"**📊 AI Score:** {rec['match_score']}/100")
                    st.write(f"**💪 Match Strength:** {rec['match_strength']}")
                
                # AI Explanation
                st.markdown("---")
                st.markdown(f"**🤖 AI Analysis:** {rec['ai_explanation']}")
                st.markdown(f"**📝 Personal Note:** {rec['personalized_note']}")
        
        st.markdown('</div>')
        
        # Visualization
        if len(st.session_state.recommendations) > 0:
            st.markdown('<div class="metric-card">')
            st.markdown("### 📊 Recommendation Analytics")
            
            # Create visualization data
            rec_df = pd.DataFrame(st.session_state.recommendations)
            
            # Rating distribution
            fig_rating = px.histogram(
                rec_df, 
                x='match_score', 
                nbins=10,
                title="📊 Distribution of Match Scores",
                labels={'match_score': 'Match Score'},
                color_discrete_sequence=['#FF6B6B', '#4ECDC4', '#45B39D', '#2E7D32', '#96CEB4']
            )
            st.plotly_chart(fig_rating, use_container_width=True)
            
            # Cost distribution
            cost_numeric = pd.to_numeric(rec_df['cost_for_two'].str.replace('₹', '').str.replace(',', ''), errors='coerce')
            fig_cost = px.histogram(
                rec_df.dropna(subset=['cost_for_two']),
                x='cost_for_two',
                nbins=10,
                title="💰 Cost Distribution",
                labels={'cost_for_two': 'Cost for Two (₹)'},
                color='#FF6B6B'
            )
            st.plotly_chart(fig_cost, use_container_width=True)
            
            st.markdown('</div>')

def generate_ai_recommendations(df, user_prefs):
    """Generate AI-powered restaurant recommendations"""
    if df.empty:
        return []
    
    # Calculate match scores
    df['rating_numeric'] = df['rate'].str.extract(r'(\d+\.?\d*)').astype(float)
    df['cost_numeric'] = df['approx_cost(for two people)'].astype(str).str.replace(r'[^\d]', '').astype(int)
    
    # Scoring algorithm
    def calculate_score(row):
        score = 0
        
        # Rating score (0-40 points)
        if pd.notna(row['rating_numeric']) and row['rating_numeric'] >= user_prefs['rating']:
            score += min(row['rating_numeric'] * 8, 40)
        
        # Cost score (0-30 points)
        if pd.notna(row['cost_numeric']):
            if user_prefs['budget_range'] == 'Low (≤₹300)' and row['cost_numeric'] <= 300:
                score += 30
            elif user_prefs['budget_range'] == 'Medium (₹300-700)' and 300 < row['cost_numeric'] <= 700:
                score += 30
            elif user_prefs['budget_range'] == 'High (₹700-1200)' and 700 < row['cost_numeric'] <= 1200:
                score += 30
            elif user_prefs['budget_range'] == 'Premium (>₹1200)' and row['cost_numeric'] > 1200:
                score += 30
        
        # Votes score (0-20 points)
        if pd.notna(row['votes']):
            score += min(row['votes'] / 100, 20)
        
        # Online ordering score (0-10 points)
        if row['online_order'] == 'Yes':
            score += 10
        
        # Table booking score (0-5 points)
        if row['book_table'] == 'Yes':
            score += 5
        
        return score
    
    df['score'] = df.apply(calculate_score, axis=1)
    
    # Sort by score and get top recommendations
    recommendations = df.nlargest(10, 'score')
    
    # Generate AI explanations
    def generate_explanation(row, rank):
        reasons = []
        
        if pd.notna(row['rating_numeric']) and row['rating_numeric'] >= user_prefs['rating']:
            reasons.append(f"High rating ({row['rate']})")
        
        if pd.notna(row['cost_numeric']):
            reasons.append(f"Budget-friendly ({row['approx_cost(for two people)']})")
        
        if row['online_order'] == 'Yes':
            reasons.append("Online ordering available")
        
        return {
            'restaurant_name': row['name'],
            'rating': row['rate'],
            'votes': int(row['votes']) if pd.notna(row['votes']) else 0,
            'cost_for_two': f"₹{row['approx_cost(for two people)']}" if pd.notna(row['approx_cost(for two people)']) else 'Not specified',
            'location': row['location'] if pd.notna(row['location']) else row['listed_in(city)'],
            'cuisine': row['cuisines'] if pd.notna(row['cuisines']) else 'Various',
            'phone': row['phone'] if pd.notna(row['phone']) else 'Not available',
            'restaurant_type': row['rest_type'] if pd.notna(row['rest_type']) else 'Casual Dining',
            'online_ordering': row['online_order'] == 'Yes',
            'table_booking': row['book_table'] == 'Yes',
            'match_score': int(row['score']),
            'match_strength': 'Strong Match' if row['score'] >= 80 else 'Good Match' if row['score'] >= 60 else 'Fair Match',
            'ai_explanation': f"#{rank} {row['name']} - This restaurant stands out with a score of {int(row['score'])}/100. {', '.join(reasons)} and has received {int(row['votes'])} customer reviews, making it a reliable choice.",
            'personalized_note': f"Perfect for your preferences! {'Great value for money' if user_prefs['budget_range'] != 'Premium (>₹1200)' else 'Premium dining experience'}."
        }
    
    return [generate_explanation(row, i+1) for i, (_, row) in enumerate(recommendations.iterrows())]

if __name__ == "__main__":
    main()
