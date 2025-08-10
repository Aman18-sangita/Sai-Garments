    const port = 4000;
    const express = require("express");
    const app = express();
    const mongoose = require("mongoose");
    const jwt = require("jsonwebtoken");
    const multer = require("multer");
    const path = require("path");
    const cors = require("cors");
    const fs = require("fs");
    const { log } = require("console");

    app.use(express.json());
    app.use(cors());

    const uploadPath = path.join(__dirname, "upload/images");
    if (!fs.existsSync(uploadPath)) {
        fs.mkdirSync(uploadPath, { recursive: true });
    }

    const storage = multer.diskStorage({
        destination: uploadPath,
        filename: (req, file, cb) => {
            cb(null, `${file.fieldname}_${Date.now()}${path.extname(file.originalname)}`);
        }
    });
    const upload = multer({ storage });

    app.use('/images', express.static(uploadPath));

    mongoose.connect("mongodb+srv://amanjais1974:RDSHARMA@cluster0.d0hdmzc.mongodb.net/SAIGARMENTS")
        .then(() => {
            console.log("MongoDB connected");
            app.listen(port, () => {
                console.log("Server running on port " + port);
            });
        })
        .catch(err => {
            console.error("MongoDB connection failed:", err);
        });

    app.get("/", (req, res) => {
        res.send("Express App is Running");
    });

    app.post("/upload", upload.single('product'), (req, res) => {
        if (!req.file) {
            return res.status(400).json({ success: 0, message: "No file uploaded" });
        }

        const imageUrl = `${req.protocol}://${req.get("host")}/images/${req.file.filename}`;
        res.json({ success: 1, image_url: imageUrl });
    });

    const productSchema = new mongoose.Schema({
        id: Number,
        name: String,
        image: String,
        category: String,
        new_price: Number,
        old_price: Number,
        date: { type: Date, default: Date.now },
        available: { type: Boolean, default: true }
    });
    const Product = mongoose.model("Product", productSchema);

    app.post("/addproduct", async (req, res) => {
        try {
            const products = await Product.find({});
            const id = products.length > 0 ? products[products.length - 1].id + 1 : 1;

            const product = new Product({
                id,
                name: req.body.name,
                image: req.body.image,
                category: req.body.category,
                new_price: req.body.new_price,
                old_price: req.body.old_price
            });

            await product.save();
            console.log("Product Saved:", product);
            res.json({ success: true, name: req.body.name });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, message: "Failed to add product" });
        }
    });

    app.post("/removeproduct", async (req, res) => {
        try {
            await Product.findOneAndDelete({ id: req.body.id });
            console.log("Product Removed with id:", req.body.id);
            res.json({ success: true, id: req.body.id });
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, message: "Failed to remove product" });
        }
    });

    app.get("/allproducts", async (req, res) => {
        try {
            const products = await Product.find({});
            res.send(products);
        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, message: "Failed to fetch products" });
        }
    });

    const Users = mongoose.model('Users', {
        name: String,
        email: {
            type: String,
            unique: true,
        },
        password: String,
        cartData: Object,
        date: {
            type: Date,
            default: Date.now,
        }
    });

    app.post('/signup', async (req, res) => {
        try {
            let check = await Users.findOne({ email: req.body.email });
            if (check) {
                return res.status(400).json({ success: false, errors: "User with this email already exists" });
            }

            let cart = {};
            for (let i = 0; i < 300; i++) {
                cart[i] = 0;
            }
            
            const user = new Users({
                name: req.body.name,
                email: req.body.email,
                password: req.body.password,
                cartData: cart,
            });

            await user.save();

            const data = { user: { id: user.id } };
            const token = jwt.sign(data, 'secret_ecom');
            res.json({ success:true,token });

        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, message: "Signup failed" });
        }
    });

    app.post('/login', async (req, res) => {
        try {
            const user = await Users.findOne({ email: req.body.email });
            if (!user) {
                return res.status(400).json({ success: false, errors: "Wrong Email ID" });
            }

            const isPasswordCorrect = req.body.password === user.password;
            if (!isPasswordCorrect) {
                return res.status(400).json({ success: false, errors: "Wrong Password" });
            }

            const data = { user: { id: user.id } };
            const token = jwt.sign(data, 'secret_ecom');
            res.json({ success: true, token });

        } catch (err) {
            console.error(err);
            res.status(500).json({ success: false, message: "Wrong Password" });
        }
    });
    //creating endpoint for newCollection Data
    // app.get('/newCollections',async (req,res)=>{
    //     let products = await Product.find({});
    //     let newcollection = products.slice(1).slice(-8);
    //     console.log("NewCollection Fetched");
    //     res.send(newcollection);
    // })
    app.get('/newCollections', async (req, res) => {
    let newcollection = await Product.find({})
    .sort({ date: -1 }) 
    .limit(8);          
    console.log("NewCollection Fetched");
    res.json(newcollection);
});

    //Creating endpoint for popular in women section
    app.get('/popularinwomen',async (req,res)=>{
        let products = await Product.find({category:"women"})
        let popular_in_women =products.slice(0,4);
        res.send(popular_in_women);
    })

    //Creating middleware to fetch user
    const fetchUser= async(req,res,next)=> {
        const token = req.header('auth-token');
        if(!token) {
            return res.status(401).json({errors:"Please authentication using valid token"})
        }
        else{
            try{
                const data = jwt.verify(token,'secret_ecom');
                req.user = data.user;
                next();
            } catch (error){
               return res.status(401).json({errors:"Invalid token"})
            }
        }
    };
    //creating endpoint for adding products in cartdata
    app.post('/addtocart',fetchUser,async (req,res) =>{
        console.log("Added", req.body.itemId);
        let userData = await Users.findOne({ _id:req.user.id});
        userData.cartData[req.body.itemId] += 1;
        await Users.findOneAndUpdate({ _id: req.user.id },{ cartData:userData.cartData });
        res.json({ success: true, message: "Added" });

    })

    //creating endpoint to remove product from cartdata
    app.post('/removefromcart',fetchUser,async (req,res)=>{
        console.log("removed", req.body.itemId);
        let userData = await Users.findOne({ _id: req.user.id});
        if(userData.cartData[req.body.itemId]>0)
        userData.cartData[req.body.itemId] -= 1;
        await Users.findOneAndUpdate({ _id: req.user.id },{ cartData: userData.cartData });
        res.json({ success: true, message: "Removed" });

    })

    //creating endpoint to get cartdata
    app.post('/getcart',fetchUser, async(req,res)=>{
        console.log("GetCart");
        let userData = await Users.findOne({_id:req.user.id});
        res.json(userData.cartData);
    })
