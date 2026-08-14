package main

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"math/rand"
	"net/http"
	"os"
	"sort"
	"strings"
	"time"

	"github.com/joho/godotenv"
	"go.mongodb.org/mongo-driver/bson"
	"go.mongodb.org/mongo-driver/bson/primitive"
	"go.mongodb.org/mongo-driver/mongo"
	"go.mongodb.org/mongo-driver/mongo/options"
)

type User struct {
	Username        string `json:"username" bson:"username"`
	Password        string `json:"password" bson:"password"`
	Role            string `json:"role" bson:"role"`
	ProfileImage    string `json:"profileImage" bson:"profileImage"`
	PredefinedBoxId int    `json:"predefinedBoxId" bson:"predefinedBoxId"`
}

// Hardcoded list of allowed users to seed the database if empty
var allowedUsers = map[string]User{
	"thiya":     {"Thiya", "1234", "SA", "", 0},
	"muthu":     {"Muthu", "1234", "User", "", 0},
	"neelaveni": {"Neelaveni", "1234", "User", "", 0},
	"divya":     {"divya", "1234", "User", "", 0},
	"vani":      {"vani", "1234", "User", "", 0},
	"santhu":    {"santhu", "1234", "User", "", 0},
	"stalin":    {"stalin", "1234", "User", "", 0},
	"kaviya":    {"kaviya", "1234", "User", "", 0},
	"harshini":  {"harshini", "1234", "User", "", 0},
	"veeramani": {"veeramani", "1234", "User", "", 0},
}

type LoginRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}


var mongoClient *mongo.Client
var usersCollection *mongo.Collection
var winnersCollection *mongo.Collection
var giftConfigCollection *mongo.Collection
var accessSettingsCollection *mongo.Collection

func initMongoDB() {
	// Load .env file
	if err := godotenv.Load(); err != nil {
		log.Println("No .env file found, using system environment variables")
	}

	mongoURI := os.Getenv("MONGODB_URI")
	if mongoURI == "" {
		log.Fatal("MONGODB_URI environment variable not set")
	}

	// Connect to MongoDB
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	client, err := mongo.Connect(ctx, options.Client().ApplyURI(mongoURI))
	if err != nil {
		log.Fatalf("Failed to connect to MongoDB: %v", err)
	}

	// Ping the database to verify connection
	err = client.Ping(ctx, nil)
	if err != nil {
		log.Fatalf("Failed to ping MongoDB: %v", err)
	}

	fmt.Println("Successfully connected to MongoDB!")
	mongoClient = client
	usersCollection = client.Database("lucky_draw").Collection("users")
	winnersCollection = client.Database("lucky_draw").Collection("winners")
	giftConfigCollection = client.Database("lucky_draw").Collection("gift_config")
	accessSettingsCollection = client.Database("lucky_draw").Collection("access_settings")

	// Seed database if empty
	seedDatabase(ctx)
	seedGiftConfig(ctx)
}

func seedDatabase(ctx context.Context) {
	count, err := usersCollection.CountDocuments(ctx, bson.M{})
	if err != nil {
		log.Printf("Failed to count users collection: %v", err)
		return
	}

	if count == 0 {
		log.Println("Seeding users collection...")
		var documents []interface{}
		for _, user := range allowedUsers {
			documents = append(documents, bson.M{
				"username": user.Username,
				"password": user.Password,
				"role":     user.Role,
			})
		}
		_, err = usersCollection.InsertMany(ctx, documents)
		if err != nil {
			log.Printf("Failed to seed users: %v", err)
		} else {
			log.Println("Database successfully seeded with default users.")
		}
	}
}

func corsMiddleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Access-Control-Allow-Origin", "*")
		w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE, PUT")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		w.Header().Set("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0")
		w.Header().Set("Pragma", "no-cache")

		if r.Method == "OPTIONS" {
			w.WriteHeader(http.StatusOK)
			return
		}
		next(w, r)
	}
}

func loginHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req LoginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	usernameKey := strings.TrimSpace(req.Username)

	// Query MongoDB instead of hardcoded map
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var dbUser User
	// Case-insensitive regex match
	filter := bson.M{"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", usernameKey)}}
	err := usersCollection.FindOne(ctx, filter).Decode(&dbUser)
	
	if err != nil {
		if err == mongo.ErrNoDocuments {
			http.Error(w, "Invalid credentials", http.StatusUnauthorized)
			return
		} else {
			http.Error(w, "Database error", http.StatusInternalServerError)
			return
		}
	} else {
		// Existing user, verify password
		if dbUser.Password != req.Password {
			http.Error(w, "Invalid credentials", http.StatusUnauthorized)
			return
		}
	}

	// Check if user has opened a box today
	now := time.Now()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	todayEnd := todayStart.Add(24 * time.Hour)

	var lastWin WinnerLog
	winFilter := bson.M{
		"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", dbUser.Username)},
		"openedAt": bson.M{
			"$gte": todayStart,
			"$lt":  todayEnd,
		},
	}

	hasOpenedToday := false
	var openedBox int = 0
	var openedResult string = ""
	var openedTime string = ""

	winErr := winnersCollection.FindOne(ctx, winFilter).Decode(&lastWin)
	if winErr == nil {
		hasOpenedToday = true
		openedBox = lastWin.BoxID
		openedResult = lastWin.Result
		openedTime = lastWin.OpenedAt.Format(time.RFC3339)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message":         "Login successful",
		"username":        dbUser.Username,
		"role":            dbUser.Role,
		"profileImage":    dbUser.ProfileImage,
		"hasOpenedToday":  hasOpenedToday,
		"boxId":           openedBox,
		"result":          openedResult,
		"openedAt":        openedTime,
		"predefinedBoxId": dbUser.PredefinedBoxId,
	})
}

type CreateUserRequest struct {
	Username        string `json:"username"`
	Password        string `json:"password"`
	Role            string `json:"role"`
	ProfileImage    string `json:"profileImage"`
	PredefinedBoxId int    `json:"predefinedBoxId"`
}

func createUserHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req CreateUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	usernameKey := strings.TrimSpace(req.Username)
	if usernameKey == "" || req.Password == "" || req.Role == "" {
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Check if user already exists
	var existingUser User
	filter := bson.M{"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", usernameKey)}}
	err := usersCollection.FindOne(ctx, filter).Decode(&existingUser)
	if err == nil {
		http.Error(w, "User already exists", http.StatusConflict)
		return
	} else if err != mongo.ErrNoDocuments {
		http.Error(w, "Database error", http.StatusInternalServerError)
		return
	}

	// Insert user
	_, err = usersCollection.InsertOne(ctx, bson.M{
		"username":        usernameKey,
		"password":        req.Password,
		"role":            req.Role,
		"profileImage":    req.ProfileImage,
		"predefinedBoxId": req.PredefinedBoxId,
	})
	if err != nil {
		http.Error(w, "Failed to create user", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{
		"message": "User created successfully",
	})
}

type UpdateUserRequest struct {
	OriginalUsername string `json:"originalUsername"`
	Username         string `json:"username"`
	Password         string `json:"password"`
	Role             string `json:"role"`
	ProfileImage     string `json:"profileImage"`
	PredefinedBoxId  int    `json:"predefinedBoxId"`
}

func updateUserHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPut {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req UpdateUserRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	originalUsername := strings.TrimSpace(req.OriginalUsername)
	newUsername := strings.TrimSpace(req.Username)
	if originalUsername == "" || newUsername == "" || req.Role == "" {
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Check if the original user exists
	filter := bson.M{"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", originalUsername)}}
	
	// Prepare update document
	updateDoc := bson.M{
		"username":        newUsername,
		"role":            req.Role,
		"predefinedBoxId": req.PredefinedBoxId,
	}
	
	if req.Password != "" {
		updateDoc["password"] = req.Password
	}
	if req.ProfileImage != "" {
		updateDoc["profileImage"] = req.ProfileImage
	}

	update := bson.M{"$set": updateDoc}

	// Update user
	res, err := usersCollection.UpdateOne(ctx, filter, update)
	if err != nil {
		http.Error(w, "Database error while updating user", http.StatusInternalServerError)
		return
	}

	if res.MatchedCount == 0 {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	// If the username changed, also update it in the winner logs
	if !strings.EqualFold(originalUsername, newUsername) {
		logFilter := bson.M{"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", originalUsername)}}
		logUpdate := bson.M{"$set": bson.M{"username": newUsername}}
		winnersCollection.UpdateMany(ctx, logFilter, logUpdate)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message": "User updated successfully",
	})
}

func getUsersHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	cursor, err := usersCollection.Find(ctx, bson.M{})
	if err != nil {
		http.Error(w, "Database error", http.StatusInternalServerError)
		return
	}
	defer cursor.Close(ctx)

	var users []User = []User{}
	for cursor.Next(ctx) {
		var u User
		if err := cursor.Decode(&u); err == nil {
			u.Password = "" // Hide passwords for security
			users = append(users, u)
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(users)
}

func deleteUserHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	username := r.URL.Query().Get("username")
	if username == "" {
		http.Error(w, "Missing username parameter", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if strings.ToLower(username) == "thiya" {
		http.Error(w, "Cannot delete primary admin user", http.StatusForbidden)
		return
	}

	filter := bson.M{"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", username)}}
	res, err := usersCollection.DeleteOne(ctx, filter)
	if err != nil {
		http.Error(w, "Failed to delete user", http.StatusInternalServerError)
		return
	}

	if res.DeletedCount == 0 {
		http.Error(w, "User not found", http.StatusNotFound)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message": "User deleted successfully",
	})
}

type WinnerLog struct {
	ID         string    `json:"id,omitempty" bson:"_id,omitempty"`
	Username   string    `json:"username" bson:"username"`
	BoxID      int       `json:"boxId" bson:"boxId"`
	Result     string    `json:"result" bson:"result"`
	OpenedAt   time.Time `json:"openedAt" bson:"openedAt"`
	Screenshot string    `json:"screenshot" bson:"screenshot"`
}

func createWinnerLogHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req WinnerLog
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	if req.Username == "" || req.BoxID == 0 || req.Result == "" {
		http.Error(w, "Missing required fields", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// Check if user already won today
	now := time.Now()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	todayEnd := todayStart.Add(24 * time.Hour)

	var existingLog WinnerLog
	filter := bson.M{
		"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", req.Username)},
		"openedAt": bson.M{
			"$gte": todayStart,
			"$lt":  todayEnd,
		},
	}
	err := winnersCollection.FindOne(ctx, filter).Decode(&existingLog)
	if err == nil {
		w.Header().Set("Content-Type", "application/json")
		w.WriteHeader(http.StatusBadRequest)
		json.NewEncoder(w).Encode(map[string]string{
			"error": "You have already selected a box today!",
		})
		return
	}

	req.OpenedAt = now

	_, err = winnersCollection.InsertOne(ctx, bson.M{
		"username":   req.Username,
		"boxId":      req.BoxID,
		"result":     req.Result,
		"openedAt":   req.OpenedAt,
		"screenshot": req.Screenshot,
	})
	if err != nil {
		http.Error(w, "Failed to save winner log", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusCreated)
	json.NewEncoder(w).Encode(map[string]string{
		"message": "Winner proof log saved successfully",
	})
}

func getWinnerLogsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	cursor, err := winnersCollection.Find(ctx, bson.M{})
	if err != nil {
		http.Error(w, "Failed to query database", http.StatusInternalServerError)
		return
	}
	defer cursor.Close(ctx)

	var logs []WinnerLog = []WinnerLog{}
	for cursor.Next(ctx) {
		var log WinnerLog
		var doc bson.M
		if err := cursor.Decode(&doc); err != nil {
			continue
		}
		// Safely decode types
		log.Username, _ = doc["username"].(string)
		if boxVal, ok := doc["boxId"]; ok {
			if boxInt, ok := boxVal.(int32); ok {
				log.BoxID = int(boxInt)
			} else if boxInt64, ok := boxVal.(int64); ok {
				log.BoxID = int(boxInt64)
			} else if boxDbl, ok := boxVal.(float64); ok {
				log.BoxID = int(boxDbl)
			}
		}
		log.Result, _ = doc["result"].(string)
		if openedAtVal, ok := doc["openedAt"]; ok {
			if ot, ok := openedAtVal.(time.Time); ok {
				log.OpenedAt = ot
			} else if ot, ok := openedAtVal.(primitive.DateTime); ok {
				log.OpenedAt = ot.Time()
			}
		}
		log.Screenshot, _ = doc["screenshot"].(string)
		if idVal, ok := doc["_id"]; ok {
			if objID, ok := idVal.(primitive.ObjectID); ok {
				log.ID = objID.Hex()
			}
		}
		logs = append(logs, log)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(logs)
}

func deleteAllWinnerLogsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodDelete {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	id := r.URL.Query().Get("id")

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	if id == "all" {
		// Delete all logs
		_, err := winnersCollection.DeleteMany(ctx, bson.M{})
		if err != nil {
			http.Error(w, "Failed to delete winner logs", http.StatusInternalServerError)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{
			"message": "All winner logs deleted successfully",
		})
	} else if id != "" && id != "undefined" {
		// Delete specific log
		objID, err := primitive.ObjectIDFromHex(id)
		if err != nil {
			http.Error(w, "Invalid ID format", http.StatusBadRequest)
			return
		}
		res, err := winnersCollection.DeleteOne(ctx, bson.M{"_id": objID})
		if err != nil {
			http.Error(w, "Failed to delete winner log", http.StatusInternalServerError)
			return
		}
		if res.DeletedCount == 0 {
			http.Error(w, "Log not found", http.StatusNotFound)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		json.NewEncoder(w).Encode(map[string]string{
			"message": "Winner log deleted successfully",
		})
	} else {
		http.Error(w, "Missing or invalid id parameter", http.StatusBadRequest)
		return
	}
}

func userStatusHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	username := r.URL.Query().Get("username")
	if username == "" {
		http.Error(w, "Missing username parameter", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Check if user exists
	var dbUser User
	filter := bson.M{"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", username)}}
	err := usersCollection.FindOne(ctx, filter).Decode(&dbUser)
	if err != nil {
		if err == mongo.ErrNoDocuments {
			http.Error(w, "User not found", http.StatusNotFound)
		} else {
			http.Error(w, "Database error", http.StatusInternalServerError)
		}
		return
	}

	// Check if opened today
	now := time.Now()
	todayStart := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, now.Location())
	todayEnd := todayStart.Add(24 * time.Hour)

	var lastWin WinnerLog
	winFilter := bson.M{
		"username": bson.M{"$regex": fmt.Sprintf("(?i)^%s$", dbUser.Username)},
		"openedAt": bson.M{
			"$gte": todayStart,
			"$lt":  todayEnd,
		},
	}

	hasOpenedToday := false
	var openedBox int = 0
	var openedResult string = ""
	var openedTime string = ""

	winErr := winnersCollection.FindOne(ctx, winFilter).Decode(&lastWin)
	if winErr == nil {
		hasOpenedToday = true
		openedBox = lastWin.BoxID
		openedResult = lastWin.Result
		openedTime = lastWin.OpenedAt.Format(time.RFC3339)
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"username":       dbUser.Username,
		"role":           dbUser.Role,
		"hasOpenedToday": hasOpenedToday,
		"boxId":          openedBox,
		"result":         openedResult,
		"openedAt":       openedTime,
	})
}

type BoxConfig struct {
	BoxID  int    `json:"boxId" bson:"boxId"`
	Result string `json:"result" bson:"result"`
	Image  string `json:"image" bson:"image"`
}

type AccessSettings struct {
	IsLocked      bool   `json:"isLocked" bson:"isLocked"`
	OpenStartTime string `json:"openStartTime" bson:"openStartTime"` // "HH:MM" 24h format, empty = no restriction
	OpenEndTime   string `json:"openEndTime" bson:"openEndTime"`     // "HH:MM" 24h format, empty = no restriction
	DisplayOrder  []int  `json:"displayOrder" bson:"displayOrder"`   // custom gift box display order
}

func getAccessSettingsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	var settings AccessSettings
	err := accessSettingsCollection.FindOne(ctx, bson.M{}).Decode(&settings)
	if err == mongo.ErrNoDocuments {
		// Return defaults
		settings = AccessSettings{IsLocked: false, OpenStartTime: "", OpenEndTime: ""}
	} else if err != nil {
		http.Error(w, "Database error", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(settings)
}

func saveAccessSettingsHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	var settings AccessSettings
	if err := json.NewDecoder(r.Body).Decode(&settings); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	_, err := accessSettingsCollection.ReplaceOne(
		ctx,
		bson.M{},
		settings,
		options.Replace().SetUpsert(true),
	)
	if err != nil {
		http.Error(w, "Failed to save settings", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{"message": "Settings saved"})
}


// shuffleBoxesHandler randomly shuffles the display order of gift boxes
// and saves it to access_settings collection.
func shuffleBoxesHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	// Get all box IDs from gift config
	cursor, err := giftConfigCollection.Find(ctx, bson.M{})
	if err != nil {
		http.Error(w, "Failed to query boxes", http.StatusInternalServerError)
		return
	}
	defer cursor.Close(ctx)

	var boxIds []int
	for cursor.Next(ctx) {
		var cfg BoxConfig
		if err := cursor.Decode(&cfg); err == nil {
			boxIds = append(boxIds, cfg.BoxID)
		}
	}

	if len(boxIds) == 0 {
		http.Error(w, "No gift boxes found", http.StatusBadRequest)
		return
	}

	// Shuffle the box IDs randomly
	r2 := rand.New(rand.NewSource(time.Now().UnixNano()))
	r2.Shuffle(len(boxIds), func(i, j int) {
		boxIds[i], boxIds[j] = boxIds[j], boxIds[i]
	})

	// Load existing settings and update DisplayOrder
	var settings AccessSettings
	findErr := accessSettingsCollection.FindOne(ctx, bson.M{}).Decode(&settings)
	if findErr != nil {
		settings = AccessSettings{}
	}
	settings.DisplayOrder = boxIds

	_, err = accessSettingsCollection.ReplaceOne(
		ctx,
		bson.M{},
		settings,
		options.Replace().SetUpsert(true),
	)
	if err != nil {
		http.Error(w, "Failed to save display order", http.StatusInternalServerError)
		return
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]interface{}{
		"message": "Gift boxes shuffled successfully",
		"order":   boxIds,
	})
}

func seedGiftConfig(ctx context.Context) {
	count, err := giftConfigCollection.CountDocuments(ctx, bson.M{})
	if err != nil {
		log.Printf("Failed to count gift config: %v", err)
		return
	}
	if count == 0 {
		log.Println("Seeding default gift configuration...")
		defaultGifts := []string{
			"Surprise Gift! 🎉", "Better Luck Next Time!", "Amazon Gift Card 💳",
			"Mystery Box 🎁", "Free Coffee ☕", "Discount Code 10% 🎫",
			"VIP Ticket 🎟️", "Try Again 🥺", "Grand Prize Winner! 🏆", "Bonus Points 🌟",
		}
		var documents []interface{}
		for i, prize := range defaultGifts {
			documents = append(documents, bson.M{
				"boxId":  i + 1,
				"result": prize,
				"image":  "",
			})
		}
		_, err = giftConfigCollection.InsertMany(ctx, documents)
		if err != nil {
			log.Printf("Failed to seed default gifts: %v", err)
		} else {
			log.Println("Default gift configuration successfully seeded.")
		}
	}
}

func getGiftConfigHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	cursor, err := giftConfigCollection.Find(ctx, bson.M{})
	if err != nil {
		http.Error(w, "Failed to query database", http.StatusInternalServerError)
		return
	}
	defer cursor.Close(ctx)

	var configs []BoxConfig = []BoxConfig{}
	for cursor.Next(ctx) {
		var cfg BoxConfig
		if err := cursor.Decode(&cfg); err == nil {
			configs = append(configs, cfg)
		}
	}

	// Load the saved display order from access settings
	var settings AccessSettings
	settingsErr := accessSettingsCollection.FindOne(ctx, bson.M{}).Decode(&settings)

	if settingsErr == nil && len(settings.DisplayOrder) == len(configs) {
		// Re-order configs by the saved display order
		orderMap := make(map[int]int) // boxId -> position
		for pos, boxId := range settings.DisplayOrder {
			orderMap[boxId] = pos
		}
		sort.Slice(configs, func(i, j int) bool {
			return orderMap[configs[i].BoxID] < orderMap[configs[j].BoxID]
		})
	} else {
		// Default: sort by boxId
		sort.Slice(configs, func(i, j int) bool {
			return configs[i].BoxID < configs[j].BoxID
		})
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(configs)
}

func saveGiftConfigHandler(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodPost {
		http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		return
	}

	var req []BoxConfig
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request body", http.StatusBadRequest)
		return
	}

	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()

	// Clear existing configs
	_, err := giftConfigCollection.DeleteMany(ctx, bson.M{})
	if err != nil {
		http.Error(w, "Failed to clear existing configuration", http.StatusInternalServerError)
		return
	}

	var documents []interface{}
	for _, cfg := range req {
		documents = append(documents, bson.M{
			"boxId":  cfg.BoxID,
			"result": cfg.Result,
			"image":  cfg.Image,
		})
	}

	if len(documents) > 0 {
		_, err = giftConfigCollection.InsertMany(ctx, documents)
		if err != nil {
			http.Error(w, "Failed to insert configuration", http.StatusInternalServerError)
			return
		}
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(map[string]string{
		"message": "Gift configuration saved successfully",
	})
}

func main() {
	initMongoDB()

	http.HandleFunc("/api/login", corsMiddleware(loginHandler))
	http.HandleFunc("/api/users", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			getUsersHandler(w, r)
		} else if r.Method == http.MethodPost {
			createUserHandler(w, r)
		} else if r.Method == http.MethodPut {
			updateUserHandler(w, r)
		} else if r.Method == http.MethodDelete {
			deleteUserHandler(w, r)
		} else {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}))
	http.HandleFunc("/api/user-status", corsMiddleware(userStatusHandler))
	http.HandleFunc("/api/gift-config", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			getGiftConfigHandler(w, r)
		} else if r.Method == http.MethodPost {
			saveGiftConfigHandler(w, r)
		} else {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}))
	http.HandleFunc("/api/access-settings", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			getAccessSettingsHandler(w, r)
		} else if r.Method == http.MethodPost {
			saveAccessSettingsHandler(w, r)
		} else {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}))
	http.HandleFunc("/api/shuffle-boxes", corsMiddleware(shuffleBoxesHandler))
	http.HandleFunc("/api/winners", corsMiddleware(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodPost {
			createWinnerLogHandler(w, r)
		} else if r.Method == http.MethodGet {
			getWinnerLogsHandler(w, r)
		} else if r.Method == http.MethodDelete {
			deleteAllWinnerLogsHandler(w, r)
		} else {
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
		}
	}))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	fmt.Printf("Backend server is running on http://localhost:%s\n", port)
	if err := http.ListenAndServe(":"+port, nil); err != nil {
		log.Fatal(err)
	}
}
