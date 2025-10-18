const express = require("express");
const app = express();
const userModel = require("./models/user");
const postModel = require("./models/post");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const cookieParser = require("cookie-parser");
const multer = require("multer");
const crypto = require("crypto");
const upload = require("./config/multerconfig");

const path = require("path");
app.set("view engine", "ejs");
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.get("/", (req, res) => {
  res.render("home");
});

app.get("/profile/upload", isLoggedIn, (req, res) => {
  res.render("upload");
});

app.post("/upload", isLoggedIn, upload.single("image"), async (req, res) => {
  let user = await userModel.findOne({ email: req.user.email });
  user.profilepic = req.file.filename;
  await user.save();
  res.redirect("/profile");
});

app.get("/profile", isLoggedIn, async (req, res) => {
  let user = await userModel.findOne({ email: req.user.email });
  await user.populate("posts");
  res.render("profile", { user });
});

app.get("/login", (req, res) => {
  res.render("login");
});

app.get("/register", (req, res) => {
  res.render("signup");
});

app.post("/register", async (req, res) => {
  const { name, username, age, email, password } = req.body;
  let user = await userModel.findOne({ email });
  if (user) return res.send("User already exists, please login");

  bcrypt.genSalt(10, (err, salt) => {
    bcrypt.hash(password, salt, async (err, hash) => {
      let newUser = await userModel.create({
        name,
        username,
        age,
        email,
        password: hash,
      });

      let token = jwt.sign(
        { email: newUser.email, id: newUser._id },
        "projectsecret"
      );
      res.cookie("token", token);
      // res.send("User created sucessfully!");
      res.redirect("/");
    });
  });
});

app.post("/login", async (req, res) => {
  const { email, password } = req.body;
  let user = await userModel.findOne({ email });
  if (!user) return res.send("User not found, please register to continue!");

  let isMatch = bcrypt.compare(password, user.password);
  if (!isMatch) return res.send("Incorrect password!!");
  let token = jwt.sign(
    {
      email: user.email,
      id: user._id,
    },
    "projectsecret"
  );
  res.cookie("token", token);
  // res.send("Login Successfull");
  res.redirect("/");
});

app.get("/logout", (req, res) => {
  res.cookie("token", "");
  res.redirect("/login");
});

app.post("/post", isLoggedIn, async (req, res) => {
  let { title, content } = req.body;
  let user = await userModel.findOne({ email: req.user.email });
  let post = await postModel.create({
    user: user._id,
    title,
    content,
  });
  user.posts.push(post._id);
  await user.save();
  res.redirect("/profile");
});

function isLoggedIn(req, res, next) {
  let token = req.cookies.token;
  if (!token) return res.redirect("/login");
  let data = jwt.verify(token, "projectsecret");
  req.user = data;
  next();
}

app.listen(3000);
