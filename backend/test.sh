
#!/bin/bash

# ==========================================
# Pharmacy Inventory API - Tests
# ==========================================

BASE_URL="${BASE_URL:-http://127.0.0.1:8000}"
API="$BASE_URL"

# Цвета
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

PASSED=0
FAILED=0
CREATED_ID=""

# ------------------------------------------
# Функция выполнения теста
# ------------------------------------------

run_test() {
    local description="$1"
    local method="$2"
    local endpoint="$3"
    local expected="$4"
    local data="${5:-}"

    echo -e "\n${YELLOW}[TEST]${NC} $description"

    if [ -n "$data" ]; then
        response=$(curl -s -w "\n%{http_code}" \
            -X "$method" \
            "$API$endpoint" \
            -H "Content-Type: application/json" \
            -d "$data")
    else
        response=$(curl -s -w "\n%{http_code}" \
            -X "$method" \
            "$API$endpoint")
    fi

    http_code=$(echo "$response" | tail -n 1)
    body=$(echo "$response" | sed '$d')

    echo "HTTP Status: $http_code"
    echo "Response: $body"

    if [ "$http_code" = "$expected" ]; then
        echo -e "${GREEN}[PASS]${NC} $description"
        ((PASSED++))
    else
        echo -e "${RED}[FAIL]${NC} $description"
        echo "Expected: $expected, received: $http_code"
        ((FAILED++))
    fi

    LAST_BODY="$body"
    LAST_CODE="$http_code"
}

# ==========================================
# 1. HEALTH CHECK
# ==========================================

run_test \
    "Health check" \
    GET \
    "/health" \
    200

# ==========================================
# 2. GET MEDICINES
# ==========================================

run_test \
    "Get all medicines" \
    GET \
    "/medicines" \
    200

# ==========================================
# 3. SEARCH MEDICINES
# ==========================================

run_test \
    "Search medicines" \
    GET \
    "/medicines?search=Paracetamol" \
    200

# ==========================================
# 4. FILTER BY MANUFACTURER
# ==========================================

run_test \
    "Filter by manufacturer" \
    GET \
    "/medicines?manufacturer=Berlin" \
    200

# ==========================================
# 5. FILTER BY PRICE
# ==========================================

run_test \
    "Filter by minimum price" \
    GET \
    "/medicines?min_price=5" \
    200

run_test \
    "Filter by maximum price" \
    GET \
    "/medicines?max_price=100" \
    200

run_test \
    "Filter by price range" \
    GET \
    "/medicines?min_price=5&max_price=100" \
    200

# ==========================================
# 6. SORTING
# ==========================================

run_test \
    "Sort by price ascending" \
    GET \
    "/medicines?sort_by=price&sort_order=asc" \
    200

run_test \
    "Sort by name descending" \
    GET \
    "/medicines?sort_by=name&sort_order=desc" \
    200

run_test \
    "Sort by expiration date" \
    GET \
    "/medicines?sort_by=expiration_date" \
    200

run_test \
    "Sort by quantity" \
    GET \
    "/medicines?sort_by=quantity&sort_order=desc" \
    200

# ==========================================
# 7. PAGINATION
# ==========================================

run_test \
    "Pagination" \
    GET \
    "/medicines?skip=0&limit=5" \
    200

run_test \
    "Pagination second page" \
    GET \
    "/medicines?skip=5&limit=5" \
    200

# ==========================================
# 8. EXPIRING MEDICINES
# ==========================================

run_test \
    "Get expiring medicines" \
    GET \
    "/medicines/expiring" \
    200

run_test \
    "Get medicines expiring within 7 days" \
    GET \
    "/medicines/expiring?days=7" \
    200

run_test \
    "Get medicines expiring within 365 days" \
    GET \
    "/medicines/expiring?days=365" \
    200

# ==========================================
# 9. CREATE MEDICINE
# ==========================================

MEDICINE_DATA='{
    "name": "Test Paracetamol",
    "active_ingredient": "Paracetamol",
    "manufacturer": "Test Pharma",
    "form": "tablet",
    "dosage": "500 mg",
    "price": 12.50,
    "quantity": 100,
    "expiration_date": "2028-12-31",
    "description": "Medicine created by API test"
}'

run_test \
    "Create medicine" \
    POST \
    "/medicines" \
    201 \
    "$MEDICINE_DATA"

# Получаем ID созданного лекарства
if [ "$LAST_CODE" = "201" ]; then
    CREATED_ID=$(echo "$LAST_BODY" | python3 -c \
        "import sys,json; print(json.load(sys.stdin)['id'])" 2>/dev/null)

    echo -e "${GREEN}Created medicine ID: $CREATED_ID${NC}"
fi

# ==========================================
# 10. GET MEDICINE BY ID
# ==========================================

if [ -n "$CREATED_ID" ]; then

    run_test \
        "Get medicine by ID" \
        GET \
        "/medicines/$CREATED_ID" \
        200

fi

# ==========================================
# 11. UPDATE MEDICINE
# ==========================================

UPDATE_DATA='{
    "name": "Updated Paracetamol",
    "active_ingredient": "Paracetamol",
    "manufacturer": "Updated Pharma",
    "form": "tablet",
    "dosage": "1000 mg",
    "price": 15.99,
    "quantity": 200,
    "expiration_date": "2029-12-31",
    "description": "Updated medicine"
}'

if [ -n "$CREATED_ID" ]; then

    run_test \
        "Update medicine" \
        PUT \
        "/medicines/$CREATED_ID" \
        200 \
        "$UPDATE_DATA"

fi

# ==========================================
# 12. MANUFACTURERS
# ==========================================

run_test \
    "Get manufacturers" \
    GET \
    "/manufacturers" \
    200

# ==========================================
# 13. PHARMACY STATISTICS
# ==========================================

run_test \
    "Get pharmacy overview statistics" \
    GET \
    "/stats/overview" \
    200

# ==========================================
# 14. VALIDATION ERRORS
# ==========================================

run_test \
    "Invalid expiration days (0)" \
    GET \
    "/medicines/expiring?days=0" \
    422

run_test \
    "Invalid expiration days (366)" \
    GET \
    "/medicines/expiring?days=366" \
    422

run_test \
    "Invalid pagination limit" \
    GET \
    "/medicines?limit=101" \
    422

run_test \
    "Negative price filter" \
    GET \
    "/medicines?min_price=-10" \
    422

run_test \
    "Invalid sorting field" \
    GET \
    "/medicines?sort_by=invalid" \
    422

run_test \
    "Invalid sorting order" \
    GET \
    "/medicines?sort_order=invalid" \
    422

run_test \
    "Minimum price greater than maximum price" \
    GET \
    "/medicines?min_price=100&max_price=10" \
    422

# ==========================================
# 15. NOT FOUND ERRORS
# ==========================================

run_test \
    "Get non-existing medicine" \
    GET \
    "/medicines/999999" \
    404

run_test \
    "Update non-existing medicine" \
    PUT \
    "/medicines/999999" \
    404 \
    "$UPDATE_DATA"

run_test \
    "Delete non-existing medicine" \
    DELETE \
    "/medicines/999999" \
    404

# ==========================================
# 16. DELETE MEDICINE
# ==========================================

if [ -n "$CREATED_ID" ]; then

    run_test \
        "Delete created medicine" \
        DELETE \
        "/medicines/$CREATED_ID" \
        204

    run_test \
        "Verify medicine deletion" \
        GET \
        "/medicines/$CREATED_ID" \
        404

fi

# ==========================================
# FINAL REPORT
# ==========================================

TOTAL=$((PASSED + FAILED))

echo ""
echo "=========================================="
echo "          TEST RESULTS"
echo "=========================================="

echo -e "${GREEN}PASSED: $PASSED${NC}"
echo -e "${RED}FAILED: $FAILED${NC}"
echo "TOTAL:  $TOTAL"

echo "=========================================="

if [ "$FAILED" -eq 0 ]; then
    echo -e "${GREEN}ALL TESTS PASSED!${NC}"
    exit 0
else
    echo -e "${RED}SOME TESTS FAILED!${NC}"
    exit 1
fi
